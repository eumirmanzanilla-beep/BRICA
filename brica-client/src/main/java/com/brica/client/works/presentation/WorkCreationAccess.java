package com.brica.client.works.presentation;

import com.brica.client.core.http.ServerSession.SessionUser;

/** Controls the assistant affordance; the server still authorizes each request. */
final class WorkCreationAccess {
    private WorkCreationAccess() { }

    static boolean canUseAssistant(SessionUser user) {
        return user != null && user.can("CLIENTS_READ")
                && user.can("WORKS_READ") && user.can("WORKS_WRITE");
    }
}
