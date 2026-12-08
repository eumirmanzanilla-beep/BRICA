package com.brica.server.web;

import com.brica.server.security.infrastructure.AppUserRepository;
import com.brica.server.security.infrastructure.PasswordConfiguration;
import com.brica.server.security.infrastructure.SecurityConfiguration;
import com.brica.server.shared.health.api.HealthController;
import jakarta.servlet.DispatcherType;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({SpaForwardController.class, HealthController.class})
@Import({SecurityConfiguration.class, PasswordConfiguration.class})
class SpaForwardAndSecurityTest {

    @MockitoBean
    private AppUserRepository securityUsers;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void forwardsDeepSpaRoutesToIndexHtmlAndServesIndexOnForwardDispatch() throws Exception {
        for (String route : new String[]{
            "/",
            "/login",
            "/inicio",
            "/clientes",
            "/clientes/42",
            "/obras",
            "/obras/nueva",
            "/obras/12/generacion",
            "/obras/12/previsualizacion",
            "/paquetes",
            "/historial",
            "/catalogo",
            "/catalogo/nuevo",
            "/catalogo/5/editar",
            "/configuraciones"
        }) {
            mockMvc.perform(get(route).secure(true))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"));
        }

        mockMvc.perform(get("/index.html").secure(true).with(req -> {
            req.setDispatcherType(DispatcherType.FORWARD);
            return req;
        }))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<div id=\"root\"></div>")));
    }

    @Test
    void keepsApiProtectedDeniesUnknownOrNonGetRoutesAndRequiresHttps() throws Exception {
        mockMvc.perform(get("/api/v1/health").secure(false))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/api/v1/clients").secure(true))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));

        mockMvc.perform(get("/unknown-route").secure(true))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/obras/12/generacion/extra").secure(true))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/inicio").secure(true).with(csrf()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/inicio").secure(false))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("HTTPS_REQUIRED"));
    }
}
