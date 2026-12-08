package com.brica.clients.application;

import java.util.List;

import com.brica.clients.domain.Client;
import com.brica.clients.domain.ClientContact;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ClientRevisionTest {

    @Test
    void etagRemainsDeterministicAndChangesWhenContactsChange() {
        var client = new Client("Constructora_Prueba", "Ana Pérez");
        String emptyEtag = ClientRevision.etag(client);
        assertEquals(emptyEtag, ClientRevision.etag(client));

        var contact = new ClientContact(client, "Luis García", "9991112233", "luis@brica.mx");
        client.replaceContacts(List.of(contact));
        String withOneContact = ClientRevision.etag(client);
        assertNotEquals(emptyEtag, withOneContact);

        contact.update("Luis García", "9991112299", "luis@brica.mx");
        String afterContactEdit = ClientRevision.etag(client);
        assertNotEquals(withOneContact, afterContactEdit);

        client.replaceContacts(List.of());
        assertEquals(emptyEtag, ClientRevision.etag(client));
    }

    @Test
    void etagToleratesNullContactsOnMockClient() {
        Client mocked = mock(Client.class);
        when(mocked.getId()).thenReturn(1L);
        when(mocked.getName()).thenReturn("Constructora Mock");
        when(mocked.getLegalRepresentative()).thenReturn("Rep");
        when(mocked.getContacts()).thenReturn(null);

        assertDoesNotThrow(() -> ClientRevision.etag(mocked));
    }
}
