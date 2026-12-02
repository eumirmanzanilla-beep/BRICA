"""Restricted BRICA DOCX analysis. No database, network, user code or persistent files."""
import base64
import copy
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import PurePosixPath

from docxtpl import DocxTemplate
from lxml import etree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
KEY = re.compile(r"\{\{([A-Z0-9_]{1,50})\}\}")
PART = re.compile(r"word/(document|header[0-9]+|footer[0-9]+)\.xml\Z")
MARKER = re.compile(r"\{\{[^{}\r\n]{0,100}\}\}|\{%[^{}\r\n]{0,100}%\}|\{#[^{}\r\n]{0,100}#\}")
SINGLE_BRACE = re.compile(r"\{[^{}\r\n\x00]{1,100}\}")
FORBIDDEN_REGIONS = {
    W + "txbxContent": "un cuadro de texto",
    W + "del": "texto eliminado del control de cambios",
    W + "ins": "texto insertado del control de cambios",
    W + "sdt": "un control de contenido",
}


def xml(content):
    if b"<!DOCTYPE" in content.upper() or b"<!ENTITY" in content.upper():
        raise ValueError("XML con declaraciones externas no admitidas.")
    return etree.fromstring(content, etree.XMLParser(resolve_entities=False, no_network=True))


def prepare(content, max_entries=512, max_expanded=20 * 1024 * 1024):
    """Return a normalized private copy and a report; original bytes stay untouched.

    Aliases make even canonical keys starting with digits safe Jinja identifiers.
    Only placeholder text is coalesced, preserving unrelated text/runs and styles.
    """
    occurrences, diagnostics, aliases, modified = [], [], {}, {}

    def marker_in(text):
        source = text or ""
        for pattern in (MARKER, SINGLE_BRACE):
            match = pattern.search(source)
            if match:
                return match.group()
        brace = re.search(r"\{\{|\}\}|[{}]", source)
        return brace.group() if brace else None

    def excerpt(text, start=None, end=None, radius=28):
        source = text or ""
        if not source.strip():
            return None
        if start is None or end is None:
            snippet = re.sub(r"\s+", " ", source).strip()
            return (snippet[:80] + "…") if len(snippet) > 80 else snippet
        left = max(0, start - radius)
        right = min(len(source), end + radius)
        snippet = re.sub(r"\s+", " ", source[left:right]).strip()
        if not snippet:
            return None
        prefix = "…" if left > 0 else ""
        suffix = "…" if right < len(source) else ""
        return f"{prefix}{snippet}{suffix}"

    def with_snippet(message, text, start=None, end=None, marker=None):
        snippet = excerpt(text, start, end)
        if snippet and snippet != marker:
            return f'{message} Fragmento: "{snippet}".'
        return message

    def invalid_markers_in(text):
        """Return every noncanonical marker and every unmatched brace sequence with spans."""
        masked = list(text)
        invalid = []
        for match in MARKER.finditer(text):
            marker = match.group()
            masked[match.start():match.end()] = "\x00" * len(marker)
            if not KEY.fullmatch(marker):
                invalid.append((marker, match.start(), match.end()))
        remainder = "".join(masked)
        for match in SINGLE_BRACE.finditer(remainder):
            marker = match.group()
            masked[match.start():match.end()] = "\x00" * len(marker)
            invalid.append((marker, match.start(), match.end()))
        remainder = "".join(masked)
        for match in re.finditer(r"\{\{|\}\}|[{}]", remainder):
            invalid.append((match.group(), match.start(), match.end()))
        invalid.sort(key=lambda item: item[1])
        return invalid

    def invalid_marker_message(marker):
        if marker == "{":
            return "El carácter '{' no inicia un marcador válido."
        if marker == "}":
            return "El carácter '}' no tiene una llave de apertura '{' correspondiente."
        if marker == "{{":
            return "Faltan las llaves de cierre '}}' del marcador."
        if marker == "}}":
            return "Las llaves de cierre '}}' no tienen un marcador de apertura '{{' correspondiente."
        if marker.startswith("{") and marker.endswith("}") and not marker.startswith("{{") and not marker.startswith("{%") and not marker.startswith("{#"):
            return "Se usaron llaves simples '{...}' en lugar de llaves dobles '{{...}}'."
        if marker.startswith("{{") and marker.endswith("}}"):
            key = marker[2:-2]
            if not key:
                return "La clave está vacía."
            if len(key) > 50:
                return f"La clave tiene {len(key)} caracteres; el máximo permitido es 50."
            invalid = []
            for character in key:
                if character not in invalid and not ("A" <= character <= "Z" or character.isdigit() or character == "_"):
                    invalid.append(character)
            if len(invalid) == 1:
                return f"El carácter {invalid[0]!r} no se reconoce en la clave."
            if invalid:
                return "Los caracteres " + ", ".join(repr(character) for character in invalid) + " no se reconocen en la clave."
            return "La clave no cumple el formato permitido."
        return f"La instrucción {marker} no se reconoce como marcador."

    def paragraph_location(part_name, number, paragraph, tables):
        cell = next(paragraph.iterancestors(W + "tc"), None)
        if cell is not None:
            row = next(cell.iterancestors(W + "tr"), None)
            table = next(row.iterancestors(W + "tbl"), None) if row is not None else None
            if table is not None and table in tables:
                table_idx = tables[table]
                rows = [child for child in table if child.tag == W + "tr"]
                cells = [child for child in row if child.tag == W + "tc"]
                if row in rows and cell in cells:
                    return f"{part_name}:t{table_idx}:r{rows.index(row) + 1}:c{cells.index(cell) + 1}:p{number}"
        return f"{part_name}:p{number}"

    def forbidden_region_label(paragraph, nodes):
        for ancestor in paragraph.iterancestors():
            if ancestor.tag in FORBIDDEN_REGIONS:
                return FORBIDDEN_REGIONS[ancestor.tag]
        for node in nodes:
            for ancestor in node.iterancestors():
                if ancestor is paragraph:
                    break
                if ancestor.tag in FORBIDDEN_REGIONS:
                    return FORBIDDEN_REGIONS[ancestor.tag]
        return None

    def error(code, location, message, marker=None):
        diagnostic = dict(code=code, location=location, message=message)
        if marker is not None:
            diagnostic["marker"] = marker
        diagnostics.append(diagnostic)

    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        entries = archive.infolist()
        names = [e.filename for e in entries]
        if len(entries) > max_entries or len(set(names)) != len(names):
            raise ValueError("Demasiadas entradas o nombres ZIP duplicados.")
        if sum(e.file_size for e in entries) > max_expanded:
            raise ValueError("El DOCX descomprimido supera el límite permitido.")
        if any(e.flag_bits & 1 or e.compress_type not in (0, 8) for e in entries):
            raise ValueError("Contenedor cifrado o compresión no admitida.")
        if not {"[Content_Types].xml", "_rels/.rels", "word/document.xml"}.issubset(names):
            raise ValueError("El archivo no es un DOCX completo.")
        for e in entries:
            path = PurePosixPath(e.filename)
            if path.is_absolute() or ".." in path.parts or "\\" in e.filename:
                raise ValueError("Ruta ZIP no admitida.")
            if "vbaproject" in e.filename.lower() or e.filename.lower().endswith(".bin"):
                raise ValueError("Contenido ejecutable no admitido.")
            if not e.filename.endswith((".xml", ".rels")):
                continue
            data = archive.read(e)
            root = xml(data)
            attr_value = next((value for node in root.iter() for value in node.attrib.values()
                               if any(token in value for token in ("{{", "}}", "{%", "{#"))), None)
            if attr_value is not None:
                error("UNSUPPORTED_REGION", e.filename, "Marcador en un atributo XML no admitido.",
                      marker_in(attr_value))
            if e.filename == "[Content_Types].xml" and b"macroEnabled" in data:
                raise ValueError("No se admiten documentos con macros.")
            if e.filename.endswith(".rels"):
                for rel in root:
                    target = rel.get("Target", "")
                    if rel.get("TargetMode", "").lower() == "external" or ":" in target or "\\" in target:
                        raise ValueError("Relaciones externas no admitidas.")
                    # Relative parent references are valid OOXML; no ZIP entries are extracted.
                continue
            if not PART.fullmatch(e.filename):
                text = "".join(root.itertext())
                if any(token in text for token in ("{{", "}}", "{%", "{#")):
                    error("UNSUPPORTED_REGION", e.filename,
                          with_snippet("Hay marcadores en una parte no admitida del documento.", text, marker=marker_in(text)),
                          marker_in(text))
                continue
            for node in root.iter():
                if (node.tag != W + "t" or next(node.iterancestors(W + "p"), None) is None) and any(
                        token in (node.text or "") for token in ("{{", "}}", "{%", "{#")):
                    error("UNSUPPORTED_REGION", e.filename,
                          with_snippet("Marcador en texto o instrucción fuera del soporte.", node.text, marker=marker_in(node.text)),
                          marker_in(node.text))
            tables = {tbl: idx for idx, tbl in enumerate(root.iter(W + "tbl"), 1)}
            for number, paragraph in enumerate(root.iter(W + "p"), 1):
                location = paragraph_location(e.filename, number, paragraph, tables)
                nodes = [n for n in paragraph.iter(W + "t")
                         if next(n.iterancestors(W + "p"), None) is paragraph]
                text = "".join(n.text or "" for n in nodes)
                if not any(t in text for t in ("{", "}")):
                    continue
                # Text boxes, drawing text, revisions and field instructions have no rendering contract.
                region_label = forbidden_region_label(paragraph, nodes)
                if region_label is not None:
                    found_marker = marker_in(text)
                    error("UNSUPPORTED_REGION", location,
                          with_snippet(f"Marcador ubicado dentro de {region_label}, lo cual no está permitido.", text, marker=found_marker),
                          found_marker)
                    continue
                matches = list(KEY.finditer(text))
                for invalid, start, end in invalid_markers_in(text):
                    error("INVALID_MARKER", location,
                          with_snippet(invalid_marker_message(invalid), text, start, end, marker=invalid),
                          invalid)
                spans, offset = [], 0
                for node in nodes:
                    size = len(node.text or "")
                    spans.append((node, offset, offset + size))
                    offset += size
                for match in reversed(matches):
                    key = match.group(1)
                    alias = next((a for a, k in aliases.items() if k == key), None)
                    if alias is None:
                        alias = f"BRICA_FIELD_{len(aliases)}"
                        aliases[alias] = key
                    occurrences.append(dict(key=key, marker=match.group(), location=location))
                    overlapping = [(n, start, end) for n, start, end in spans
                                   if start < match.end() and end > match.start()]
                    for index, (node, start, end) in enumerate(overlapping):
                        before = (node.text or "")[:max(0, match.start() - start)]
                        after = (node.text or "")[min(end, match.end()) - start:]
                        node.text = before + ("{{ " + alias + " }}" if index == 0 else "") + after
                # Field instructions and non-w:t text must not hide a placeholder.
                for node in paragraph.iter():
                    if node.tag in (W + "instrText", W + "delText") and any(
                            t in (node.text or "") for t in ("{{", "}}", "{%", "{#")):
                        detail = "un campo o instrucción de Word" if node.tag == W + "instrText" else "texto eliminado del control de cambios"
                        found_marker = marker_in(node.text)
                        error("UNSUPPORTED_REGION", location,
                              with_snippet(f"Marcador ubicado en {detail}, lo cual no está permitido.", node.text, marker=found_marker),
                              found_marker)
            modified[e.filename] = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
        normalized = io.BytesIO()
        with zipfile.ZipFile(normalized, "w", zipfile.ZIP_DEFLATED) as output:
            for entry in entries:
                output.writestr(entry.filename, modified.get(entry.filename, archive.read(entry)))
    if not diagnostics:
        template = DocxTemplate(io.BytesIO(normalized.getvalue()))
        detected = template.get_undeclared_template_variables()
        if detected != set(aliases):
            error("UNSUPPORTED_REGION", "document", "El procesador no reconoce todos los marcadores.")
    occurrences.sort(key=lambda o: (o["location"], o["key"]))
    return normalized.getvalue(), aliases, dict(occurrences=occurrences, diagnostics=diagnostics,
                                               staticDocument=not occurrences and not diagnostics)


LOCATION_RE = re.compile(
    r"^word/(document|header([0-9]+)|footer([0-9]+))\.xml(?::t([0-9]+):r([0-9]+):c([0-9]+))?(?::p([0-9]+))?\Z"
)


class RenderValidationError(ValueError):
    """Controlled domain validation failure during DOCX rendering."""


def _format_location(location):
    if not location or location == "document":
        return "documento"
    match = LOCATION_RE.fullmatch(location)
    if not match:
        return location
    _, header_num, footer_num, table, row, col, paragraph = match.groups()
    if header_num:
        area = f"encabezado {header_num}"
    elif footer_num:
        area = f"pie {footer_num}"
    else:
        area = "cuerpo"
    if table and row and col:
        return f"{area}, tabla {table}, fila {row}, col. {col}"
    if paragraph:
        return f"{area}, párrafo {paragraph}"
    return area


def _format_render_diagnostics(diagnostics):
    first = diagnostics[0]
    location = _format_location(first.get("location"))
    marker = first.get("marker")
    detail = first.get("message") or "Marcador o región no admitida."
    where = f"{location}, «{marker}»" if marker else location
    extra = len(diagnostics) - 1
    suffix = f" (+{extra} problema(s) más en la plantilla)" if extra > 0 else ""
    return f"La plantilla contiene marcadores no admitidos ({where}): {detail}{suffix}"


def render_document(content, values, max_entries=512, max_expanded=20 * 1024 * 1024,
                    max_output=10 * 1024 * 1024):
    """Render an already-approved marker set without mutating the source bytes."""
    normalized, aliases, report = prepare(content, max_entries, max_expanded)
    if report["diagnostics"]:
        raise RenderValidationError(_format_render_diagnostics(report["diagnostics"]))
    if not isinstance(values, dict) or set(values) != set(aliases.values()):
        if isinstance(values, dict):
            missing = sorted(set(aliases.values()) - set(values))
            extra = sorted(set(values) - set(aliases.values()))
            parts = []
            if missing:
                parts.append("faltan: " + ", ".join(missing))
            if extra:
                parts.append("sobran: " + ", ".join(extra))
            detail = f" ({'; '.join(parts)})" if parts else ""
            raise RenderValidationError(f"Los valores no coinciden con los marcadores registrados{detail}.")
        raise RenderValidationError("Los valores no coinciden con los marcadores registrados.")
    if any(not isinstance(value, str) for value in values.values()):
        raise RenderValidationError("Los valores de generación deben ser texto.")
    # Isolate each resolved marker in its own run, retaining its original run
    # properties. RichText would discard those properties and affect formatting.
    normalized = _bold_resolved_markers(normalized, aliases, values)
    template = DocxTemplate(io.BytesIO(normalized))
    template.render({alias: values[key] if values[key].strip() else "{{" + key + "}}"
                     for alias, key in aliases.items()}, autoescape=True)
    output = io.BytesIO()
    template.save(output)
    rendered = output.getvalue()
    if not rendered or len(rendered) > max_output:
        raise RenderValidationError("La salida supera el límite permitido.")
    return rendered


def _bold_resolved_markers(content, aliases, values):
    marker = re.compile(r"\{\{ (BRICA_FIELD_[0-9]+) \}\}")
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(content)) as source, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as target:
        for entry in source.infolist():
            data = source.read(entry)
            if PART.fullmatch(entry.filename):
                root = xml(data)
                for run in list(root.iter(W + "r")):
                    if not any(child.tag == W + "t" and marker.search(child.text or "") for child in run):
                        continue
                    parent = run.getparent()
                    index = parent.index(run)
                    properties = run.find(W + "rPr")

                    def insert(child, bold=False):
                        nonlocal index
                        segment = etree.Element(W + "r", attrib=run.attrib, nsmap=run.nsmap)
                        if properties is not None:
                            segment.append(copy.deepcopy(properties))
                        if bold:
                            props = segment.find(W + "rPr")
                            if props is None:
                                props = etree.Element(W + "rPr")
                                segment.insert(0, props)
                            for name in ("b", "bCs"):
                                setting = props.find(W + name)
                                if setting is None:
                                    setting = etree.SubElement(props, W + name)
                                setting.attrib.pop(W + "val", None)
                        segment.append(child)
                        parent.insert(index, segment)
                        index += 1

                    for child in run:
                        if child.tag == W + "rPr":
                            continue
                        matches = list(marker.finditer(child.text or "")) if child.tag == W + "t" else []
                        if not matches:
                            insert(copy.deepcopy(child))
                            continue
                        start = 0
                        for match in matches:
                            for text, bold in ((child.text[start:match.start()], False),
                                               (match.group(), bool(values[aliases[match.group(1)]].strip()))):
                                if text:
                                    part = copy.deepcopy(child)
                                    part.text = text
                                    part.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                                    insert(part, bold)
                            start = match.end()
                        if child.text[start:]:
                            part = copy.deepcopy(child)
                            part.text = child.text[start:]
                            part.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                            insert(part)
                    parent.remove(run)
                data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
            target.writestr(entry, data)
    return out.getvalue()


def main():
    operation = "analyze"
    try:
        # Bound JSON and base64 before decoding; Java enforces its own smaller upload limit.
        raw = sys.stdin.buffer.read(16 * 1024 * 1024 + 1)
        if len(raw) > 16 * 1024 * 1024:
            raise ValueError("Carga demasiado grande.")
        request = json.loads(raw)
        operation = request.get("operation", "analyze")
        content = base64.b64decode(request["content"], validate=True)
        if operation == "analyze":
            _, _, report = prepare(content, request["maxEntries"], request["maxExpandedBytes"])
            print(json.dumps(report, ensure_ascii=True))
        elif operation == "render":
            rendered = render_document(content, request["values"], request["maxEntries"],
                                       request["maxExpandedBytes"], request["maxOutputBytes"])
            print(json.dumps(dict(content=base64.b64encode(rendered).decode("ascii"),
                                  sha256=hashlib.sha256(rendered).hexdigest()), ensure_ascii=True))
        else:
            raise ValueError("Operación no admitida.")
    except RenderValidationError as error:
        if operation == "render":
            print(json.dumps(dict(error="RENDER_REJECTED", message=str(error)), ensure_ascii=True))
            sys.exit(2)
        # Neither parser traces nor internal paths belong in the protocol.
        print(json.dumps(dict(occurrences=[], staticDocument=False, diagnostics=[dict(
            code="INVALID_DOCX", location="file", message="DOCX inválido, inseguro o no procesable.")])))
    except Exception as error:
        if operation == "render":
            # Neither parser traces nor internal paths belong in the protocol.
            print(type(error).__name__, file=sys.stderr)
            print(json.dumps(dict(error="RENDER_FAILED",
                                  message="No se pudo procesar el DOCX en el renderizador documental."),
                             ensure_ascii=True))
            sys.exit(1)
        # Neither parser traces nor internal paths belong in the protocol.
        print(json.dumps(dict(occurrences=[], staticDocument=False, diagnostics=[dict(
            code="INVALID_DOCX", location="file", message="DOCX inválido, inseguro o no procesable.")])))


if __name__ == "__main__":
    main()
