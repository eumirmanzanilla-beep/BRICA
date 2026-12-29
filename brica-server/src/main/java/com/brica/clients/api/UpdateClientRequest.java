
package com.brica.clients.api;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UpdateClientRequest(

        @NotBlank(message = "El campo es obligatorio.")
        @Size(
                max = 255,
                message = "El campo no debe superar 255 caracteres."
        )
        @Pattern(
                regexp = "^[\\p{L}][\\p{L}\\p{N} _.,-]*$",
                message = "El nombre del cliente debe iniciar con una letra y solo admite letras, números, espacios, puntos, comas y guiones."
        )
        String name,

        @NotBlank(message = "El campo es obligatorio.")
        @Size(
                max = 255,
                message = "El campo no debe superar 255 caracteres."
        )
        String legalRepresentative,

        @Size(
                max = 1000,
                message = "El campo no debe superar 1000 caracteres."
        )
        String documentName,

        @Valid
        @Size(max = 100, message = "Máximo 100 contactos.")
        List<@NotNull(message = "El contacto es obligatorio.") @Valid ClientContactRequest> contacts,

        @Size(max = 100, message = "Máximo 100 paquetes.")
        List<@NotNull(message = "El identificador es obligatorio.") @Positive(message = "El identificador debe ser positivo.") Long> linkedPackageIds

) {
    public UpdateClientRequest(String name, String legalRepresentative) {
        this(name, legalRepresentative, null, null, null);
    }
}
