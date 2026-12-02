import base64
import io
import json
from pathlib import Path
import subprocess
import sys
import unittest
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "main/python"))
from brica_docx import prepare, render_document
from docxtpl import DocxTemplate
from docx import Document
from lxml import etree

SCRIPT = Path(__file__).resolve().parents[2] / "main/python/brica_docx.py"
FIXTURES = Path(__file__).resolve().parents[1] / "resources/documents"


def modify(content, part, change):
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(content)) as src, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as dst:
        for name in src.namelist():
            dst.writestr(name, change(src.read(name)) if name == part else src.read(name))
    return out.getvalue()


class DocxTests(unittest.TestCase):
    def setUp(self):
        self.content = (FIXTURES / "acta-inicio-prototipo.docx").read_bytes()

    def test_repeated_split_runs_table_header_footer_and_real_docxtpl_compatibility(self):
        original = bytes(self.content)
        normalized, aliases, report = prepare(original)
        self.assertEqual([], report["diagnostics"])
        self.assertEqual(4, len(report["occurrences"]))
        self.assertEqual({"NOMBRE_OBRA", "NOMBRE_CLIENTE"}, set(aliases.values()))
        self.assertEqual(original, self.content)
        template = DocxTemplate(io.BytesIO(normalized))
        template.render({a: "Obra <A> & Cliente" for a in aliases}, autoescape=True)
        output = io.BytesIO()
        template.save(output)
        with zipfile.ZipFile(output) as archive:
            for name in ["word/document.xml", "word/header1.xml", "word/footer1.xml"]:
                data = archive.read(name)
                self.assertNotIn(b"{{", data)
                self.assertIn(b"&lt;A&gt; &amp;", data)

    def test_static_is_explicit_candidate(self):
        _, _, report = prepare((FIXTURES / "documento-estatico.docx").read_bytes())
        self.assertTrue(report["staticDocument"])

    def test_render_document_replaces_registered_markers_without_mutating_the_template(self):
        original = bytes(self.content)

        rendered = render_document(original, {
            "NOMBRE_OBRA": "Obra <A> & B",
            "NOMBRE_CLIENTE": "Cliente <C> & D",
        })

        self.assertEqual(original, self.content)
        with zipfile.ZipFile(io.BytesIO(rendered)) as archive:
            for name in ["word/document.xml", "word/header1.xml", "word/footer1.xml"]:
                data = archive.read(name)
                self.assertNotIn(b"{{", data)
                self.assertIn(b"&lt;", data)
                self.assertIn(b"&amp;", data)

    def test_render_document_rejects_missing_or_unregistered_values(self):
        with self.assertRaises(ValueError):
            render_document(self.content, {"NOMBRE_OBRA": "Obra"})
        with self.assertRaises(ValueError):
            render_document(self.content, {
                "NOMBRE_OBRA": "Obra",
                "NOMBRE_CLIENTE": "Cliente",
                "EXTRA": "No permitido",
            })

    def test_render_preserves_optional_markers_and_bolds_only_resolved_values(self):
        document = Document()
        paragraph = document.add_paragraph()
        run = paragraph.add_run("Antes {{NOMBRE_OBRA}} / {{LOCALIDAD}} y {{NOMBRE_OBRA}} después")
        run.italic = True
        document.add_table(rows=1, cols=1).cell(0, 0).text = "{{NOMBRE_OBRA}} {{LOCALIDAD}}"
        document.sections[0].header.paragraphs[0].text = "{{NOMBRE_OBRA}} {{LOCALIDAD}}"
        document.sections[0].footer.paragraphs[0].text = "{{NOMBRE_OBRA}} {{LOCALIDAD}}"
        template = io.BytesIO()
        document.save(template)

        rendered = render_document(template.getvalue(), {"NOMBRE_OBRA": "Obra <A> & B", "LOCALIDAD": ""})

        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        with zipfile.ZipFile(io.BytesIO(rendered)) as archive:
            for part in ("word/document.xml", "word/header1.xml", "word/footer1.xml"):
                root = etree.fromstring(archive.read(part))
                resolved = root.xpath('//w:r[w:t="Obra <A> & B"]', namespaces=ns)
                missing = root.xpath('//w:r[w:t="{{LOCALIDAD}}"]', namespaces=ns)
                self.assertTrue(resolved, part)
                self.assertTrue(missing, part)
                self.assertTrue(all(run.find("w:rPr/w:b", ns) is not None for run in resolved))
                self.assertTrue(all(run.find("w:rPr/w:b", ns) is None for run in missing))
            root = etree.fromstring(archive.read("word/document.xml"))
            first = root.xpath("//w:body/w:p[1]", namespaces=ns)[0]
            self.assertEqual("Antes Obra <A> & B / {{LOCALIDAD}} y Obra <A> & B después",
                             "".join(first.xpath(".//w:t/text()", namespaces=ns)))
            self.assertTrue(all(run.find("w:rPr/w:i", ns) is not None
                                for run in first.xpath("./w:r[w:t]", namespaces=ns)))
            self.assertFalse(first.xpath('./w:r[w:t="Antes "]/w:rPr/w:b', namespaces=ns))

    def test_render_split_marker_retains_first_run_style_and_enables_bold(self):
        document = Document()
        paragraph = document.add_paragraph()
        first = paragraph.add_run("Texto {{NOMBRE_")
        first.italic = True
        first.bold = False
        paragraph.add_run("OBRA}} final")
        template = io.BytesIO()
        document.save(template)

        rendered = render_document(template.getvalue(), {"NOMBRE_OBRA": "Proyecto"})

        result = Document(io.BytesIO(rendered))
        self.assertEqual("Texto Proyecto final", result.paragraphs[0].text)
        value = next(run for run in result.paragraphs[0].runs if run.text == "Proyecto")
        self.assertTrue(value.bold)
        self.assertTrue(value.italic)
        self.assertFalse(result.paragraphs[0].runs[0].bold)

    def test_cross_paragraph_marker_is_invalid_not_static(self):
        _, _, report = prepare((FIXTURES / "marcador-entre-parrafos.docx").read_bytes())
        self.assertFalse(report["staticDocument"])
        self.assertEqual(2, len(report["diagnostics"]))

    def test_exact_50_character_key_and_numeric_keys(self):
        for key in ["A" * 50, "123", "_0"]:
            content = modify(self.content, "word/header1.xml", lambda b: b.replace(b"NOMBRE_CLIENTE", key.encode()))
            _, aliases, report = prepare(content)
            self.assertEqual([], report["diagnostics"])
            self.assertIn(key, aliases.values())

    def test_noncanonical_markers_and_jinja_are_blocked(self):
        for marker in [b"{{lower}}", b"{{ A }}", b"{{" + b"A" * 51 + b"}}", b"{% if x %}",
                       b"{{x.__class__}}", b"{# comment #}", b"{{A|e}}"]:
            with self.subTest(marker=marker):
                content = modify(self.content, "word/header1.xml", lambda b: b.replace(b"{{NOMBRE_CLIENTE}}", marker))
                _, _, report = prepare(content)
                self.assertTrue(report["diagnostics"])
                self.assertFalse(report["staticDocument"])
                self.assertEqual(marker.decode(), report["diagnostics"][0]["marker"])

    def test_invalid_marker_reports_the_specific_key_character(self):
        content = modify(self.content, "word/header1.xml",
                         lambda b: b.replace(b"{{NOMBRE_CLIENTE}}", b"{{NOMBRE,CLIENTE}}"))

        _, _, report = prepare(content)

        self.assertEqual("{{NOMBRE,CLIENTE}}", report["diagnostics"][0]["marker"])
        self.assertIn("El carácter ',' no se reconoce en la clave.", report["diagnostics"][0]["message"])

    def test_standalone_closing_brace_identifies_the_specific_problem_and_snippet(self):
        content = modify(self.content, "word/header1.xml",
                         lambda b: b.replace(b"{{NOMBRE_CLIENTE}}", b"{{NOMBRE_CLIENTE}}}"))

        _, _, report = prepare(content)

        self.assertEqual("}", report["diagnostics"][0]["marker"])
        self.assertIn("El carácter '}' no tiene una llave de apertura '{' correspondiente.",
                      report["diagnostics"][0]["message"])
        self.assertIn("Fragmento:", report["diagnostics"][0]["message"])
        self.assertIn("{{NOMBRE_CLIENTE}}}", report["diagnostics"][0]["message"])

    def test_single_brace_marker_is_reported_as_one_diagnostic_with_key_context(self):
        content = modify(self.content, "word/header1.xml",
                         lambda b: b.replace(b"{{NOMBRE_CLIENTE}}", b"{NOMBRE_CLIENTE}"))

        _, _, report = prepare(content)

        self.assertEqual(1, len(report["diagnostics"]))
        self.assertEqual("{NOMBRE_CLIENTE}", report["diagnostics"][0]["marker"])
        self.assertIn("llaves simples", report["diagnostics"][0]["message"])

    def test_table_paragraph_location_includes_table_row_and_cell(self):
        _, _, report = prepare(self.content)

        self.assertTrue(any(":t1:r" in o["location"] and ":c" in o["location"] for o in report["occurrences"]))

    def test_text_box_and_field_instructions_are_not_silently_ignored(self):
        for fragment in [b"<w:r><w:instrText>{{HIDDEN}}</w:instrText></w:r>",
                         b'<w:fldSimple w:instr="{{123}}"><w:r><w:t>Literal</w:t></w:r></w:fldSimple>',
                         b"<w:r><w:txbxContent><w:p><w:r><w:t>{{HIDDEN}}</w:t></w:r></w:p></w:txbxContent></w:r>"]:
            content = modify(self.content, "word/header1.xml", lambda b: b.replace(b"<w:r><w:t>{{NOMBRE_CLIENTE}}</w:t></w:r>", fragment))
            _, _, report = prepare(content)
            self.assertTrue(any(d["code"] == "UNSUPPORTED_REGION" for d in report["diagnostics"]))

        textbox = modify(self.content, "word/header1.xml",
                         lambda b: b.replace(b"<w:r><w:t>{{NOMBRE_CLIENTE}}</w:t></w:r>",
                                             b"<w:r><w:txbxContent><w:p><w:r><w:t>{{HIDDEN}}</w:t></w:r></w:p></w:txbxContent></w:r>"))
        _, _, report = prepare(textbox)
        self.assertTrue(any("cuadro de texto" in d["message"] for d in report["diagnostics"]))

    def test_notes_are_not_silently_ignored(self):
        out = io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(self.content)) as src, zipfile.ZipFile(out, "w") as dst:
            for n in src.namelist():
                dst.writestr(n, src.read(n))
            dst.writestr("word/comments.xml", '<comments><text>{{HIDDEN}}</text></comments>')
        _, _, report = prepare(out.getvalue())
        self.assertTrue(any(d["code"] == "UNSUPPORTED_REGION" for d in report["diagnostics"]))

    def test_external_relationships_and_xml_entities_are_rejected(self):
        bad = modify(self.content, "word/_rels/document.xml.rels", lambda b: b.replace(b"</Relationships>",
                     b'<Relationship Id="evil" Target="http://localhost/private" TargetMode="External"/></Relationships>'))
        with self.assertRaises(ValueError):
            prepare(bad)
        bad = modify(self.content, "word/header1.xml", lambda b: b'<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + b)
        with self.assertRaises(ValueError):
            prepare(bad)

    def test_archive_traversal_duplicates_and_limits(self):
        for name in ["../evil.xml", "/evil.xml", "word/document.xml"]:
            out = io.BytesIO()
            with zipfile.ZipFile(io.BytesIO(self.content)) as src, zipfile.ZipFile(out, "w") as dst:
                for n in src.namelist():
                    dst.writestr(n, src.read(n))
                dst.writestr(name, "<evil/>")
            with self.assertRaises(ValueError):
                prepare(out.getvalue())
        with self.assertRaises(ValueError):
            prepare(self.content, max_entries=1)
        with self.assertRaises(ValueError):
            prepare(self.content, max_expanded=100)

    def test_cli_render_rejection_returns_structured_error_and_nonzero_exit(self):
        payload = json.dumps({
            "operation": "render",
            "content": base64.b64encode(self.content).decode("ascii"),
            "values": {"NOMBRE_OBRA": "Solo uno"},
            "maxEntries": 512,
            "maxExpandedBytes": 20 * 1024 * 1024,
            "maxOutputBytes": 10 * 1024 * 1024,
        }).encode("utf-8")
        result = subprocess.run([sys.executable, "-I", str(SCRIPT)], input=payload, capture_output=True, check=False)

        self.assertEqual(2, result.returncode)
        body = json.loads(result.stdout.decode("utf-8"))
        self.assertEqual("RENDER_REJECTED", body["error"])
        self.assertIn("Los valores no coinciden", body["message"])
        self.assertIn("NOMBRE_CLIENTE", body["message"])
        self.assertNotIn("occurrences", body)

    def test_cli_render_diagnostic_includes_location_and_marker(self):
        broken = modify(self.content, "word/header1.xml",
                        lambda b: b.replace(b"{{NOMBRE_CLIENTE}}", b"{NOMBRE_CLIENTE}"))
        payload = json.dumps({
            "operation": "render",
            "content": base64.b64encode(broken).decode("ascii"),
            "values": {"NOMBRE_OBRA": "Obra"},
            "maxEntries": 512,
            "maxExpandedBytes": 20 * 1024 * 1024,
            "maxOutputBytes": 10 * 1024 * 1024,
        }).encode("utf-8")
        result = subprocess.run([sys.executable, "-I", str(SCRIPT)], input=payload, capture_output=True, check=False)

        self.assertEqual(2, result.returncode)
        body = json.loads(result.stdout.decode("utf-8"))
        self.assertEqual("RENDER_REJECTED", body["error"])
        self.assertIn("encabezado 1", body["message"])
        self.assertIn("{NOMBRE_CLIENTE}", body["message"])
        self.assertIn("llaves simples", body["message"])

    def test_cli_render_invalid_docx_returns_render_failed_and_nonzero_exit(self):
        payload = json.dumps({
            "operation": "render",
            "content": base64.b64encode(b"not-a-zip").decode("ascii"),
            "values": {},
            "maxEntries": 512,
            "maxExpandedBytes": 20 * 1024 * 1024,
            "maxOutputBytes": 10 * 1024 * 1024,
        }).encode("utf-8")
        result = subprocess.run([sys.executable, "-I", str(SCRIPT)], input=payload, capture_output=True, check=False)

        self.assertEqual(1, result.returncode)
        body = json.loads(result.stdout.decode("utf-8"))
        self.assertEqual("RENDER_FAILED", body["error"])
        self.assertNotIn("occurrences", body)


if __name__ == "__main__":
    unittest.main()
