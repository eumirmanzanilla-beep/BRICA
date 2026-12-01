package com.brica.generation.infrastructure;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import javax.imageio.ImageIO;

import com.brica.documents.application.DocumentException;
import com.brica.generation.application.port.DocumentPreviewer;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Converts a memory-only DOCX in a fresh LibreOffice profile, then rasterizes
 * the PDF. Neither the PDF nor preview pages are persisted by the application.
 */
@Component
public class LibreOfficeDocumentPreviewer implements DocumentPreviewer {
    private final String libreOffice;
    private final int timeoutSeconds;
    private final int maxPages;
    private final int maxBytes;

    public LibreOfficeDocumentPreviewer(
            @Value("${brica.generation.libreoffice:soffice}") String libreOffice,
            @Value("${brica.documents.timeout-seconds:20}") int timeoutSeconds,
            @Value("${brica.generation.preview-max-pages:20}") int maxPages,
            @Value("${brica.generation.preview-max-bytes:10485760}") int maxBytes) {
        this.libreOffice = libreOffice;
        this.timeoutSeconds = timeoutSeconds;
        this.maxPages = maxPages;
        this.maxBytes = maxBytes;
    }

    @Override
    public List<Page> preview(byte[] docx) {
        if (docx == null || docx.length == 0) {
            throw unavailable();
        }
        Path workspace = null;
        try {
            workspace = Files.createTempDirectory("brica-preview-");
            Path source = workspace.resolve("source.docx");
            Path profile = Files.createDirectory(workspace.resolve("profile"));
            Path output = Files.createDirectory(workspace.resolve("output"));
            Files.write(source, docx);

            var command = executable();
            var process = new ProcessBuilder(command, "-env:UserInstallation=" + profile.toUri().toASCIIString(),
                    "--headless", "--nologo", "--nofirststartwizard", "--convert-to", "pdf:writer_pdf_Export",
                    "--outdir", output.toString(), source.toString()).redirectError(ProcessBuilder.Redirect.DISCARD)
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            if (!process.waitFor(timeoutSeconds, java.util.concurrent.TimeUnit.SECONDS) || process.exitValue() != 0) {
                process.destroyForcibly();
                throw unavailable();
            }
            Path pdf = output.resolve("source.pdf");
            if (!Files.isRegularFile(pdf) || Files.size(pdf) == 0 || Files.size(pdf) > maxBytes) {
                throw unavailable();
            }
            return render(Files.readAllBytes(pdf));
        } catch (IOException | InterruptedException exception) {
            if (exception instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            throw unavailable();
        } finally {
            deleteWorkspace(workspace);
        }
    }

    private List<Page> render(byte[] pdf) throws IOException {
        try (PDDocument document = Loader.loadPDF(pdf)) {
            if (document.getNumberOfPages() == 0 || document.getNumberOfPages() > maxPages) {
                throw unavailable();
            }
            var renderer = new PDFRenderer(document);
            var pages = new java.util.ArrayList<Page>();
            int total = 0;
            for (int index = 0; index < document.getNumberOfPages(); index++) {
                var image = renderer.renderImageWithDPI(index, 120, ImageType.RGB);
                var bytes = new java.io.ByteArrayOutputStream();
                if (!ImageIO.write(image, "png", bytes)) {
                    throw unavailable();
                }
                total = Math.addExact(total, bytes.size());
                if (total > maxBytes) {
                    throw unavailable();
                }
                pages.add(new Page(bytes.toByteArray(), image.getWidth(), image.getHeight()));
            }
            return List.copyOf(pages);
        } catch (IllegalArgumentException | ArithmeticException exception) {
            throw unavailable();
        }
    }

    private String executable() {
        // On Windows, soffice.com preserves headless process completion and
        // console semantics when a configured executable points to soffice.exe.
        if (System.getProperty("os.name", "").toLowerCase(java.util.Locale.ROOT).contains("win")) {
            Path console = "soffice".equalsIgnoreCase(libreOffice)
                    ? Path.of(System.getenv().getOrDefault("ProgramFiles", "C:\\Program Files"),
                            "LibreOffice", "program", "soffice.com")
                    : libreOffice.toLowerCase(java.util.Locale.ROOT).endsWith("soffice.exe")
                            ? Path.of(libreOffice.substring(0, libreOffice.length() - 3) + "com")
                            : Path.of(libreOffice);
            if (Files.isRegularFile(console)) {
                return console.toString();
            }
        }
        return libreOffice;
    }

    private void deleteWorkspace(Path workspace) {
        if (workspace == null) {
            return;
        }
        try (var paths = Files.walk(workspace)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
                Files.deleteIfExists(path);
            }
        } catch (IOException ignored) {
            // The isolated temporary data contains only this preview; it is not application storage.
        }
    }

    private DocumentException unavailable() {
        return new DocumentException(503, "DOCUMENT_PREVIEW_UNAVAILABLE",
                "No se pudo preparar la vista previa. Comprueba el conversor documental y vuelve a intentar.");
    }
}
