package com.brica.server.integration;

import java.io.ByteArrayOutputStream;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.brica.documents.application.RegisterReferenceFieldService;
import com.brica.documents.domain.ReferenceAttribute;
import com.brica.server.security.SecurityTestData;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "brica.security.allow-insecure-http=true"
)
class Spec004ApiContractsIntegrationTest {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18-alpine");

    @TempDir
    static Path STORAGE;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("brica.documents.storage-root", STORAGE::toString);
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PasswordEncoder passwords;

    @Autowired
    private RegisterReferenceFieldService registerFields;

    @LocalServerPort
    private int port;

    @BeforeEach
    void prepareData() {
        SecurityTestData.installAdmin(jdbc, passwords);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated("IntegrationAdmin", null, List.of()));
        SecurityContextHolder.setContext(context);
        try {
            for (var entry : Map.of(
                    "NOMBRE_OBRA", ReferenceAttribute.WORK_NAME,
                    "NOMBRE_CLIENTE", ReferenceAttribute.CLIENT_NAME).entrySet()) {
                if (jdbc.queryForObject("SELECT count(*) FROM reference_fields WHERE key = ?", Long.class, entry.getKey()) == 0) {
                    registerFields.register(entry.getKey(), entry.getKey(), entry.getValue());
                }
            }
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void clientsContractsSupportPunctuationContactsSearchEtagAndPackageLinkPermissions() throws Exception {
        var admin = new Session();
        admin.login("IntegrationAdmin");

        var created = admin.send("POST", "/clients", JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez",
                "documentName", "Constructora Norte Doc",
                "contacts", List.of(Map.of("name", "Ana López", "phone", "9991112233", "email", "ana@norte.mx"))
        )), true);
        assertEquals(201, created.statusCode(), created.body());
        String etag1 = created.headers().firstValue("ETag").orElseThrow();
        JsonNode createdJson = JSON.readTree(created.body());
        long clientId = createdJson.path("id").asLong();
        assertEquals("Constructora Norte Doc", createdJson.path("documentName").asText());
        assertEquals(1, createdJson.path("contacts").size());
        assertEquals("Ana López", createdJson.path("contacts").get(0).path("name").asText());
        assertEquals(0L, createdJson.path("workCount").asLong());

        var searchByName = admin.get("/clients?page=0&size=50&q=" + encode("Norte, S.A."));
        assertEquals(200, searchByName.statusCode());
        long totalNorte = Long.parseLong(searchByName.headers().firstValue("X-Total-Count").orElseThrow());
        assertTrue(totalNorte >= 1);
        assertEquals(clientId, findById(JSON.readTree(searchByName.body()), clientId).path("id").asLong());

        var searchByRep = admin.get("/clients?page=0&size=50&q=" + encode("Laura Pérez"));
        assertEquals(200, searchByRep.statusCode());
        assertEquals(clientId, findById(JSON.readTree(searchByRep.body()), clientId).path("id").asLong());

        var missingPrecondition = admin.send("PUT", "/clients/" + clientId, JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez"
        )), true);
        assertEquals(428, missingPrecondition.statusCode(), missingPrecondition.body());

        long contactId = createdJson.path("contacts").get(0).path("id").asLong();
        var updatedContacts = admin.sendWithEtag("PUT", "/clients/" + clientId, JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez",
                "contacts", List.of(
                        Map.of("id", contactId, "name", "Ana López", "phone", "9991112233", "email", "ana@norte.mx"),
                        Map.of("name", "Luis Gómez", "phone", "9994445566", "email", "luis@norte.mx"))
        )), etag1);
        assertEquals(200, updatedContacts.statusCode(), updatedContacts.body());
        String etag2 = updatedContacts.headers().firstValue("ETag").orElseThrow();
        assertNotEquals(etag1, etag2);
        assertEquals(2, JSON.readTree(updatedContacts.body()).path("contacts").size());

        var staleUpdate = admin.sendWithEtag("PUT", "/clients/" + clientId, JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez",
                "contacts", List.of()
        )), etag1);
        assertEquals(412, staleUpdate.statusCode(), staleUpdate.body());
        assertEquals("STALE_CLIENT", JSON.readTree(staleUpdate.body()).path("code").asText());

        var pkgRes = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "name", uniqueName("PkgCliente_"),
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(201, pkgRes.statusCode(), pkgRes.body());
        long pkgId = JSON.readTree(pkgRes.body()).path("id").asLong();

        var linkPkg = admin.sendWithEtag("PUT", "/clients/" + clientId, JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez",
                "linkedPackageIds", List.of(pkgId)
        )), etag2);
        assertEquals(200, linkPkg.statusCode(), linkPkg.body());
        assertEquals(List.of(pkgId), toLongList(JSON.readTree(linkPkg.body()).path("linkedPackageIds")));
        assertEquals(pkgId, JSON.readTree(linkPkg.body()).path("linkedPackages").get(0).path("id").asLong());

        String writerOnlyUser = "WriterOnly_" + uniqueToken();
        SecurityTestData.install(jdbc, passwords, writerOnlyUser, "CLIENTS_READ", "CLIENTS_WRITE");
        var writerOnly = new Session();
        writerOnly.login(writerOnlyUser);

        var readWithoutConfigAdmin = writerOnly.get("/clients/" + clientId);
        assertEquals(200, readWithoutConfigAdmin.statusCode(), readWithoutConfigAdmin.body());
        assertEquals(1, JSON.readTree(readWithoutConfigAdmin.body()).path("linkedPackages").size());

        var forbiddenCreateLink = writerOnly.send("POST", "/clients", JSON.writeValueAsString(Map.of(
                "name", "Cliente Sin Permiso Config",
                "legalRepresentative", "Rep",
                "linkedPackageIds", List.of(pkgId)
        )), true);
        assertEquals(403, forbiddenCreateLink.statusCode(), forbiddenCreateLink.body());

        String latestEtag = readWithoutConfigAdmin.headers().firstValue("ETag").orElseThrow();
        var forbiddenUpdateLink = writerOnly.sendWithEtag("PUT", "/clients/" + clientId, JSON.writeValueAsString(Map.of(
                "name", "Constructora Norte, S.A. de C.V.",
                "legalRepresentative", "Ing. Laura Pérez",
                "linkedPackageIds", List.of()
        )), latestEtag);
        assertEquals(403, forbiddenUpdateLink.statusCode(), forbiddenUpdateLink.body());
    }

    @Test
    void worksContractsExposeEtagFiltersPendingDocsUpdatedAtAndClientDeleted() throws Exception {
        var admin = new Session();
        admin.login("IntegrationAdmin");

        String clientName = "Cliente Obras " + uniqueToken();
        var clientRes = admin.send("POST", "/clients", JSON.writeValueAsString(Map.of(
                "name", clientName,
                "legalRepresentative", "Rep Obras"
        )), true);
        assertEquals(201, clientRes.statusCode(), clientRes.body());
        long clientId = JSON.readTree(clientRes.body()).path("id").asLong();
        String clientEtag = clientRes.headers().firstValue("ETag").orElseThrow();

        var workRes = admin.send("POST", "/works", JSON.writeValueAsString(Map.of(
                "clientId", clientId,
                "name", "Puente Sur " + uniqueToken(),
                "location", "Mérida"
        )), true);
        assertEquals(201, workRes.statusCode(), workRes.body());
        assertTrue(workRes.headers().firstValue("ETag").isPresent());
        JsonNode workJson = JSON.readTree(workRes.body());
        long workId = workJson.path("id").asLong();
        assertEquals(clientName, workJson.path("clientName").asText());
        assertFalse(workJson.path("clientDeleted").asBoolean());
        assertEquals("IN_PROGRESS", workJson.path("status").asText());
        assertTrue(workJson.path("hasPendingDocs").asBoolean());
        OffsetDateTime updatedBefore = OffsetDateTime.parse(workJson.path("updatedAt").asText());

        var byId = admin.get("/works?page=0&size=50&q=" + workId);
        assertEquals(200, byId.statusCode());
        assertEquals("1", byId.headers().firstValue("X-Total-Count").orElseThrow());
        assertEquals(workId, JSON.readTree(byId.body()).get(0).path("id").asLong());

        var byClient = admin.get("/works?page=0&size=50&clientId=" + clientId);
        assertEquals(200, byClient.statusCode());
        assertEquals("1", byClient.headers().firstValue("X-Total-Count").orElseThrow());

        Thread.sleep(10);
        byte[] pdf = "%PDF-1.7\nContrato de prueba Spec 004\n%%EOF".getBytes(StandardCharsets.UTF_8);
        var upload = admin.attachment(workId, "CONTRACT", "contrato.pdf", pdf);
        assertEquals(201, upload.statusCode(), upload.body());
        long attachmentId = JSON.readTree(upload.body()).path("id").asLong();

        var afterUpload = JSON.readTree(admin.get("/works/" + workId).body());
        assertFalse(afterUpload.path("hasPendingDocs").asBoolean());
        OffsetDateTime updatedAfterUpload = OffsetDateTime.parse(afterUpload.path("updatedAt").asText());
        assertTrue(updatedAfterUpload.isAfter(updatedBefore));

        Thread.sleep(10);
        var deleteAtt = admin.send("DELETE", "/works/" + workId + "/attachments/" + attachmentId, "", true);
        assertEquals(204, deleteAtt.statusCode(), deleteAtt.body());

        var afterDeleteAtt = JSON.readTree(admin.get("/works/" + workId).body());
        assertTrue(afterDeleteAtt.path("hasPendingDocs").asBoolean());
        OffsetDateTime updatedAfterDelete = OffsetDateTime.parse(afterDeleteAtt.path("updatedAt").asText());
        assertTrue(updatedAfterDelete.isAfter(updatedAfterUpload));

        String refreshedClientEtag = admin.get("/clients/" + clientId).headers().firstValue("ETag").orElse(clientEtag);
        assertEquals(204, admin.sendWithEtag("DELETE", "/clients/" + clientId, "", refreshedClientEtag).statusCode());

        var listAfterClientDelete = admin.get("/works?page=0&size=50&q=" + encode(clientName));
        assertEquals(200, listAfterClientDelete.statusCode());
        assertTrue(findById(JSON.readTree(listAfterClientDelete.body()), workId).path("clientDeleted").asBoolean());
    }

    @Test
    void packagesTemplatesVersionsAndReferenceFieldsEnforceSpec004Contracts() throws Exception {
        var admin = new Session();
        admin.login("IntegrationAdmin");

        String sharedPkgName = uniqueName("Paquete_Pin_");
        var createdPkg = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "name", sharedPkgName,
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(201, createdPkg.statusCode(), createdPkg.body());
        JsonNode pkgNode = JSON.readTree(createdPkg.body());
        long pkgId = pkgNode.path("id").asLong();
        String pkgEtag = createdPkg.headers().firstValue("ETag").orElseThrow();
        assertEquals("CONFIRMED", pkgNode.path("state").asText());
        assertFalse(pkgNode.path("ready").asBoolean());
        assertFalse(pkgNode.path("pinned").asBoolean());
        assertTrue(pkgNode.path("clientId").isNull());
        assertTrue(pkgNode.path("linkedClientIds").isEmpty());

        var duplicatePkg = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "name", sharedPkgName,
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(409, duplicatePkg.statusCode(), duplicatePkg.body());
        assertEquals("PACKAGE_NAME_IN_USE", JSON.readTree(duplicatePkg.body()).path("code").asText());

        var otherPkg = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "name", "A_" + uniqueName("NoFijado_"),
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(201, otherPkg.statusCode(), otherPkg.body());

        var pinnedRes = admin.sendWithEtag("PUT", "/document-packages/" + pkgId + "/pin", "{\"pinned\":true}", pkgEtag);
        assertEquals(200, pinnedRes.statusCode(), pinnedRes.body());
        assertTrue(JSON.readTree(pinnedRes.body()).path("pinned").asBoolean());
        pkgEtag = pinnedRes.headers().firstValue("ETag").orElseThrow();

        var pkgList = admin.get("/document-packages?page=0&size=50");
        assertEquals(200, pkgList.statusCode());
        assertTrue(Long.parseLong(pkgList.headers().firstValue("X-Total-Count").orElseThrow()) >= 2);
        assertEquals(pkgId, JSON.readTree(pkgList.body()).get(0).path("id").asLong());

        var createdTpl = admin.sendWithEtag("POST", "/document-packages/" + pkgId + "/templates",
                JSON.writeValueAsString(Map.of("name", "Anexo Compartido " + uniqueToken())), pkgEtag);
        assertEquals(201, createdTpl.statusCode(), createdTpl.body());
        JsonNode tplNode = JSON.readTree(createdTpl.body()).path("template");
        long tplId = tplNode.path("id").asLong();
        assertEquals("GENERAL", tplNode.path("documentType").asText());
        assertTrue(tplNode.path("clientId").isNull());
        assertTrue(tplNode.path("workId").isNull());

        var invalidDirect = admin.multipartDirect(
                "/document-templates/" + tplId + "/versions/direct",
                fixture("marcador-desconocido"),
                "Version Invalida",
                UUID.randomUUID());
        assertEquals(400, invalidDirect.statusCode(), invalidDirect.body());
        JsonNode problem = JSON.readTree(invalidDirect.body());
        assertEquals("INVALID_TEMPLATE", problem.path("code").asText());
        assertTrue(problem.path("diagnostics").isArray() && !problem.path("diagnostics").isEmpty());
        assertEquals(0, JSON.readTree(admin.get("/document-templates/" + tplId + "/versions").body()).size());

        var validDirect = admin.multipartDirect(
                "/document-templates/" + tplId + "/versions/direct",
                fixture("acta-inicio-prototipo"),
                "Version Directa 1",
                UUID.randomUUID());
        assertEquals(201, validDirect.statusCode(), validDirect.body());
        JsonNode verNode = JSON.readTree(validDirect.body());
        assertEquals(1, verNode.path("number").asInt());
        assertFalse(verNode.path("registeredAt").asText().isBlank());
        assertFalse(verNode.path("fields").isEmpty());

        var pkgReadyNow = admin.get("/document-packages/" + pkgId);
        assertTrue(JSON.readTree(pkgReadyNow.body()).path("ready").asBoolean());
        pkgEtag = pkgReadyNow.headers().firstValue("ETag").orElseThrow();

        long c1 = createClient(admin, "Cliente MN Uno " + uniqueToken());
        long c2 = createClient(admin, "Cliente MN Dos " + uniqueToken());
        long w1 = createWork(admin, c1, "Obra MN Uno " + uniqueToken());
        long w2 = createWork(admin, c2, "Obra MN Dos " + uniqueToken());

        var linkedRes = admin.sendWithEtag("PUT", "/document-packages/" + pkgId + "/clients",
                JSON.writeValueAsString(Map.of("clientIds", List.of(c1, c2))), pkgEtag);
        assertEquals(200, linkedRes.statusCode(), linkedRes.body());
        assertEquals(List.of(c1, c2), toLongList(JSON.readTree(linkedRes.body()).path("linkedClientIds")));
        assertEquals(1, JSON.readTree(admin.get("/works/" + w1 + "/document-options").body()).size());
        assertEquals(1, JSON.readTree(admin.get("/works/" + w2 + "/document-options").body()).size());

        var workPkg = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "workId", w1,
                "name", uniqueName("PkgObra_"),
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(201, workPkg.statusCode(), workPkg.body());
        long workPkgId = JSON.readTree(workPkg.body()).path("id").asLong();
        String workPkgEtag = workPkg.headers().firstValue("ETag").orElseThrow();
        var rejectWorkScopedClients = admin.sendWithEtag("PUT", "/document-packages/" + workPkgId + "/clients",
                JSON.writeValueAsString(Map.of("clientIds", List.of(c1, c2))), workPkgEtag);
        assertEquals(409, rejectWorkScopedClients.statusCode(), rejectWorkScopedClients.body());
        assertEquals("PACKAGE_WORK_SCOPED", JSON.readTree(rejectWorkScopedClients.body()).path("code").asText());

        // Reference fields: NUMBER & EMAIL, GET /{id}, search by {{KEY}} and description, PUT update, 409/204 delete
        String numKey = "NUM_" + uniqueToken();
        String longVisible = "Etiqueta numerica extendida " + "x".repeat(100);
        var createdNum = admin.send("POST", "/reference-fields", JSON.writeValueAsString(Map.of(
                "key", numKey,
                "visibleName", longVisible,
                "additionalType", "NUMBER",
                "description", "Folio consecutivo de bitácora"
        )), true);
        assertEquals(201, createdNum.statusCode(), createdNum.body());
        long numId = JSON.readTree(createdNum.body()).path("id").asLong();

        var createdEmail = admin.send("POST", "/reference-fields", JSON.writeValueAsString(Map.of(
                "key", "EMAIL_" + uniqueToken(),
                "visibleName", "Correo residente",
                "additionalType", "EMAIL",
                "description", "Correo institucional"
        )), true);
        assertEquals(201, createdEmail.statusCode(), createdEmail.body());
        long emailId = JSON.readTree(createdEmail.body()).path("id").asLong();

        var fetchedNum = admin.get("/reference-fields/" + numId);
        assertEquals(200, fetchedNum.statusCode(), fetchedNum.body());
        assertEquals("NUMBER", JSON.readTree(fetchedNum.body()).path("type").asText());
        assertFalse(JSON.readTree(fetchedNum.body()).path("systemDefined").asBoolean());
        assertEquals("Folio consecutivo de bitácora", JSON.readTree(fetchedNum.body()).path("description").asText());

        var searchField = admin.get("/reference-fields?page=0&size=50&q=" + encode("{{" + numKey + "}}"));
        assertEquals(200, searchField.statusCode());
        assertEquals("1", searchField.headers().firstValue("X-Total-Count").orElseThrow());

        var updatedEmail = admin.send("PUT", "/reference-fields/" + emailId, JSON.writeValueAsString(Map.of(
                "visibleName", "Correo de obra actualizado",
                "description", "Aviso supervisión semanal"
        )), true);
        assertEquals(200, updatedEmail.statusCode(), updatedEmail.body());
        assertEquals("Aviso supervisión semanal",
                JSON.readTree(admin.get("/reference-fields/" + emailId).body()).path("description").asText());

        Long systemFieldId = jdbc.queryForObject(
                "SELECT id_reference_field FROM reference_fields WHERE key = 'NOMBRE_OBRA'", Long.class);
        var deleteSystem = admin.send("DELETE", "/reference-fields/" + systemFieldId, "", true);
        assertEquals(409, deleteSystem.statusCode(), deleteSystem.body());
        assertEquals("SYSTEM_REFERENCE_FIELD_PROTECTED", JSON.readTree(deleteSystem.body()).path("code").asText());

        assertEquals(204, admin.send("DELETE", "/reference-fields/" + numId, "", true).statusCode());
        assertEquals(204, admin.send("DELETE", "/reference-fields/" + emailId, "", true).statusCode());
    }

    @Test
    void globalHistoryAndOutputPreviewSupportSoftDeletedWorksAndRolePermissions() throws Exception {
        var admin = new Session();
        admin.login("IntegrationAdmin");

        long clientId = createClient(admin, "Cliente Historial " + uniqueToken());
        long workId = createWork(admin, clientId, "Obra Historial " + uniqueToken());

        var pkgRes = admin.send("POST", "/document-packages", JSON.writeValueAsString(Map.of(
                "clientId", clientId,
                "name", uniqueName("PkgHist_"),
                "templateIds", List.of(),
                "confirm", true
        )), true);
        assertEquals(201, pkgRes.statusCode(), pkgRes.body());
        long pkgId = JSON.readTree(pkgRes.body()).path("id").asLong();
        String pkgEtag = pkgRes.headers().firstValue("ETag").orElseThrow();

        var tplRes = admin.sendWithEtag("POST", "/document-packages/" + pkgId + "/templates",
                JSON.writeValueAsString(Map.of("name", "Acta Historial " + uniqueToken())), pkgEtag);
        assertEquals(201, tplRes.statusCode(), tplRes.body());
        long tplId = JSON.readTree(tplRes.body()).path("template").path("id").asLong();

        var verRes = admin.multipartDirect(
                "/document-templates/" + tplId + "/versions/direct",
                fixture("acta-inicio-prototipo"),
                "Version 1",
                UUID.randomUUID());
        assertEquals(201, verRes.statusCode(), verRes.body());

        var latestPkg = JSON.readTree(admin.get("/document-packages/" + pkgId).body());
        long pkgRev = latestPkg.path("revision").asLong();
        assertTrue(latestPkg.path("ready").asBoolean());

        var startRes = admin.send("POST", "/works/" + workId + "/generations", JSON.writeValueAsString(Map.of(
                "creationKey", UUID.randomUUID().toString(),
                "packageId", pkgId,
                "packageRevision", pkgRev,
                "selections", List.of(Map.of("templateId", tplId, "version", 1))
        )), true);
        assertEquals(201, startRes.statusCode(), startRes.body());
        long genId = JSON.readTree(startRes.body()).path("id").asLong();
        long docId = JSON.readTree(startRes.body()).path("documents").get(0).path("id").asLong();
        String genEtag = startRes.headers().firstValue("ETag").orElseThrow();

        var confirmRes = admin.sendWithEtag("POST", "/works/" + workId + "/generations/" + genId + "/confirmation",
                "{\"substitutionsReviewed\":false}", genEtag);
        assertEquals(200, confirmRes.statusCode(), confirmRes.body());
        assertEquals("FINALIZED", JSON.readTree(confirmRes.body()).path("state").asText());

        String practicanteUser = "Practicante_" + uniqueToken();
        installSeededRoleUser(practicanteUser, "Practicante");
        var practicante = new Session();
        practicante.login(practicanteUser);

        String invitadoUser = "Invitado_" + uniqueToken();
        installSeededRoleUser(invitadoUser, "Invitado");
        var invitado = new Session();
        invitado.login(invitadoUser);

        var activeHistory = practicante.get("/generations?page=0&size=20&includeDeleted=false");
        assertEquals(200, activeHistory.statusCode(), activeHistory.body());
        long activeCount = Long.parseLong(activeHistory.headers().firstValue("X-Total-Count").orElseThrow());
        assertTrue(activeCount >= 1);
        JsonNode activeEntry = findById(JSON.readTree(activeHistory.body()), genId);
        assertNotNull(activeEntry);
        assertFalse(activeEntry.path("workDeleted").asBoolean());
        assertFalse(activeEntry.path("confirmedAt").asText().isBlank());

        var forbiddenHistory = invitado.get("/generations?page=0&size=20&includeDeleted=false");
        assertEquals(403, forbiddenHistory.statusCode());
        var forbiddenPreview = invitado.get("/works/" + workId + "/generations/" + genId + "/documents/" + docId + "/output-preview");
        assertEquals(403, forbiddenPreview.statusCode());
        var forbiddenDownload = practicante.get("/works/" + workId + "/generations/" + genId + "/documents/" + docId + "/file");
        assertEquals(403, forbiddenDownload.statusCode());

        assertEquals(204, admin.send("DELETE", "/works/" + workId, "", true).statusCode());

        var hiddenDeleted = practicante.get("/generations?page=0&size=20&includeDeleted=false");
        assertEquals(200, hiddenDeleted.statusCode());
        assertNull(findById(JSON.readTree(hiddenDeleted.body()), genId));

        var withDeleted = practicante.get("/generations?page=0&size=20&includeDeleted=true");
        assertEquals(200, withDeleted.statusCode(), withDeleted.body());
        long deletedCount = Long.parseLong(withDeleted.headers().firstValue("X-Total-Count").orElseThrow());
        assertTrue(deletedCount >= 1);
        JsonNode deletedEntry = findById(JSON.readTree(withDeleted.body()), genId);
        assertNotNull(deletedEntry);
        assertTrue(deletedEntry.path("workDeleted").asBoolean());

        var previewDeleted = practicante.get("/works/" + workId + "/generations/" + genId + "/documents/" + docId + "/output-preview");
        assertEquals(200, previewDeleted.statusCode(), previewDeleted.body());
        JsonNode previewNode = JSON.readTree(previewDeleted.body());
        assertEquals(docId, previewNode.path("documentId").asLong());
        assertTrue(previewNode.path("pages").isArray() && !previewNode.path("pages").isEmpty());
        byte[] png = Base64.getDecoder().decode(previewNode.path("pages").get(0).path("pngBase64").asText());
        assertTrue(png.length > 8);
        assertEquals((byte) 0x89, png[0]);
        assertEquals((byte) 'P', png[1]);
    }

    private void installSeededRoleUser(String username, String roleName) {
        Long roleId = jdbc.queryForObject("SELECT id_role FROM roles WHERE name = ?", Long.class, roleName);
        jdbc.update("""
                INSERT INTO app_users (role_id, username, name, password_hash, status)
                VALUES (?, ?, ?, ?, 'ACTIVE')
                """, roleId, username, "Usuario " + roleName, passwords.encode("TestUser123"));
    }

    private long createClient(Session admin, String name) throws Exception {
        var res = admin.send("POST", "/clients", JSON.writeValueAsString(Map.of(
                "name", name,
                "legalRepresentative", "Representante"
        )), true);
        assertEquals(201, res.statusCode(), res.body());
        return JSON.readTree(res.body()).path("id").asLong();
    }

    private long createWork(Session admin, long clientId, String name) throws Exception {
        var res = admin.send("POST", "/works", JSON.writeValueAsString(Map.of(
                "clientId", clientId,
                "name", name,
                "location", "Mérida"
        )), true);
        assertEquals(201, res.statusCode(), res.body());
        return JSON.readTree(res.body()).path("id").asLong();
    }

    private static byte[] fixture(String name) {
        try (var in = Spec004ApiContractsIntegrationTest.class.getResourceAsStream("/documents/" + name + ".docx")) {
            assertNotNull(in, "Fixture not found: " + name);
            return in.readAllBytes();
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static String uniqueName(String prefix) {
        return prefix + uniqueToken();
    }

    private static String uniqueToken() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private static JsonNode findById(JsonNode array, long id) {
        for (JsonNode item : array) {
            if (item.path("id").asLong() == id) {
                return item;
            }
        }
        return null;
    }

    private static List<Long> toLongList(JsonNode array) {
        var result = new java.util.ArrayList<Long>();
        for (JsonNode item : array) {
            result.add(item.asLong());
        }
        return result;
    }

    class Session {
        private final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        private String token;
        private String header;

        URI uri(String path) {
            return URI.create("http://localhost:" + port + "/api/v1" + path);
        }

        HttpResponse<String> get(String path) throws Exception {
            return http.send(HttpRequest.newBuilder(uri(path)).GET().build(), HttpResponse.BodyHandlers.ofString());
        }

        void csrf() throws Exception {
            var body = JSON.readTree(get("/auth/csrf").body());
            token = body.path("token").asText();
            header = body.path("headerName").asText();
        }

        void login(String username) throws Exception {
            csrf();
            var response = http.send(HttpRequest.newBuilder(uri("/auth/login"))
                    .header(header, token)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString("username=" + username + "&password=TestUser123"))
                    .build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(200, response.statusCode(), response.body());
            csrf();
        }

        HttpResponse<String> send(String method, String path, String body, boolean sendCsrf) throws Exception {
            var builder = HttpRequest.newBuilder(uri(path))
                    .header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(body));
            if (sendCsrf) {
                builder.header(header, token);
            }
            return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }

        HttpResponse<String> sendWithEtag(String method, String path, String body, String etag) throws Exception {
            return http.send(HttpRequest.newBuilder(uri(path))
                    .header("Content-Type", "application/json")
                    .header(header, token)
                    .header("If-Match", etag)
                    .method(method, HttpRequest.BodyPublishers.ofString(body))
                    .build(), HttpResponse.BodyHandlers.ofString());
        }

        HttpResponse<String> multipartDirect(String path, byte[] docxBytes, String name, UUID confirmationId) throws Exception {
            String boundary = "test-" + UUID.randomUUID();
            var body = new ByteArrayOutputStream();
            var parts = new LinkedHashMap<String, String>();
            parts.put("name", name);
            parts.put("confirmationId", confirmationId.toString());
            for (var entry : parts.entrySet()) {
                body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\""
                        + entry.getKey() + "\"\r\n\r\n" + entry.getValue() + "\r\n").getBytes(StandardCharsets.UTF_8));
            }
            body.write(("--" + boundary
                    + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"plantilla.docx\""
                    + "\r\nContent-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            body.write(docxBytes);
            body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            return http.send(HttpRequest.newBuilder(uri(path))
                    .header(header, token)
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                    .build(), HttpResponse.BodyHandlers.ofString());
        }

        HttpResponse<String> attachment(long workId, String kind, String filename, byte[] content) throws Exception {
            String boundary = "test-" + UUID.randomUUID();
            var body = new ByteArrayOutputStream();
            body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"kind\"\r\n\r\n"
                    + kind + "\r\n").getBytes(StandardCharsets.UTF_8));
            body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\""
                    + filename + "\"\r\nContent-Type: application/octet-stream\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            body.write(content);
            body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            return http.send(HttpRequest.newBuilder(uri("/works/" + workId + "/attachments"))
                    .header(header, token)
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                    .build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
