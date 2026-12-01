package com.brica.client.works.presentation;

import com.brica.client.core.http.ServerSession.SessionUser;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class WorkCreationAccessTest {
    @Test
    void requiresAllThreePermissionsForTheAssistant() {
        assertFalse(WorkCreationAccess.canUseAssistant(null));
        assertFalse(WorkCreationAccess.canUseAssistant(user("CLIENTS_READ", "WORKS_WRITE")));
        assertFalse(WorkCreationAccess.canUseAssistant(user("CLIENTS_READ", "WORKS_READ")));
        assertFalse(WorkCreationAccess.canUseAssistant(user("WORKS_READ", "WORKS_WRITE")));
        assertTrue(WorkCreationAccess.canUseAssistant(user("CLIENTS_READ", "WORKS_READ", "WORKS_WRITE")));
    }

    private static SessionUser user(String... permissions) {
        return new SessionUser(1L, "test", "Test", 1L, "Test", true, Set.of(permissions));
    }
}
