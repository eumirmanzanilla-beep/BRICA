package com.brica.clients.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ClientContactRequest(
        @Positive(message = "El identificador debe ser positivo.")
        Long id,

        @NotBlank(message = "El campo es obligatorio.")
        @Size(max = 150, message = "El campo no debe superar 150 caracteres.")
        String name,

        @NotBlank(message = "El campo es obligatorio.")
        @Size(max = 50, message = "El campo no debe superar 50 caracteres.")
        String phone,

        @NotBlank(message = "El campo es obligatorio.")
        @Size(max = 255, message = "El campo no debe superar 255 caracteres.")
        String email
) {
}
