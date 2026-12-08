package com.brica.documents.application;

import java.util.List;
import com.brica.documents.domain.DocxAnalysis;

public class DocumentException extends RuntimeException {
    private final int status;
    private final String code;
    private final List<DocxAnalysis.Diagnostic> diagnostics;

    public DocumentException(int status, String code, String message) {
        this(status, code, message, List.of());
    }

    public DocumentException(int status, String code, String message, List<DocxAnalysis.Diagnostic> diagnostics) {
        super(message);
        this.status = status;
        this.code = code;
        this.diagnostics = diagnostics == null ? List.of() : List.copyOf(diagnostics);
    }

    public int status() { return status; }
    public String code() { return code; }
    public List<DocxAnalysis.Diagnostic> diagnostics() { return diagnostics; }

    public static String suggestionFor(String code) {
        if (code == null) {
            return "Revisa la selección o consulta su estado antes de reintentar.";
        }
        return switch (code) {
            case "INVALID_TEMPLATE" ->
                    "Corrige los marcadores señalados en la plantilla DOCX o regístralos primero en el catálogo documental.";
            case "GENERATION_RENDER_REJECTED" ->
                    "Abre la plantilla DOCX en Word, corrige el problema señalado, registra una nueva versión vigente en «Paquetes, plantillas y versiones» y prepara un borrador nuevo.";
            case "DOCX_RENDERER_UNAVAILABLE", "DOCX_ANALYZER_UNAVAILABLE" ->
                    "Comprueba que el entorno Python del servidor (BRICA_DOCUMENT_PYTHON y BRICA_DOCUMENT_SCRIPT) esté disponible y actualizado, y vuelve a intentar.";
            case "DOCUMENT_PREVIEW_UNAVAILABLE" ->
                    "Comprueba que LibreOffice esté instalado y accesible para el servidor (BRICA_LIBREOFFICE_PATH), o usa «Descargar borrador DOCX» para revisarlo en Word.";
            case "TEMPLATE_FILE_UNAVAILABLE" ->
                    "Registra una nueva versión vigente de la plantilla en «Paquetes, plantillas y versiones» y prepara un borrador nuevo.";
            case "GENERATION_VALUES_INVALID" ->
                    "Completa los datos faltantes o inválidos en la obra y pulsa «Actualizar desde el origen», o selecciona el campo y pulsa «Proponer sustitución».";
            case "GENERATION_SOURCE_STALE" ->
                    "Pulsa «Actualizar desde el origen» para traer los valores vigentes y revisa el borrador antes de confirmar.";
            case "GENERATION_SUBSTITUTIONS_UNREVIEWED" ->
                    "Revisa las sustituciones propuestas en la tabla y confirma nuevamente para aprobarlas.";
            case "DOCUMENT_SELECTION_STALE" ->
                    "Cierra y vuelve a abrir esta ventana para recargar los paquetes y versiones vigentes.";
            case "STALE_GENERATION" ->
                    "Recarga el historial de elaboraciones y revisa la versión más reciente antes de volver a intentar.";
            case "GENERATION_NOT_EDITABLE", "GENERATION_NOT_DELETABLE" ->
                    "Las elaboraciones finalizadas son de solo lectura; prepara un borrador nuevo si necesitas generar otra versión.";
            case "GENERATED_DOCUMENT_UNAVAILABLE", "DOWNLOAD_UNAVAILABLE", "DOCUMENT_STORAGE_UNAVAILABLE" ->
                    "Verifica el almacenamiento de documentos del servidor y vuelve a intentar.";
            case "GENERATION_RENDERER_BUSY", "ANALYZER_BUSY" ->
                    "Espera unos segundos a que termine el proceso en curso y vuelve a intentar.";
            default -> "Revisa la selección o consulta su estado antes de reintentar.";
        };
    }
}
