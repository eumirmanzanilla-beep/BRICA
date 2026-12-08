package com.brica.server.web;

import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class SpaForwardController {

    @GetMapping({
        "/",
        "/login",
        "/inicio",
        "/clientes",
        "/clientes/{id:[^.]+}",
        "/obras",
        "/obras/{id:[^.]+}",
        "/obras/{id:[^.]+}/{section:[^.]+}",
        "/paquetes",
        "/historial",
        "/catalogo",
        "/catalogo/{id:[^.]+}",
        "/catalogo/{id:[^.]+}/{action:[^.]+}",
        "/configuraciones"
    })
    public String forwardSpa() {
        return "forward:/index.html";
    }
}
