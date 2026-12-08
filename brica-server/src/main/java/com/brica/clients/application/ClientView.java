package com.brica.clients.application;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.regex.Pattern;

import com.brica.clients.domain.Client;
import com.brica.clients.domain.ClientContact;
import com.brica.server.shared.validation.domain.InputRules;

public record ClientView(
        Client client,
        long workCount,
        List<Long> linkedPackageIds,
        List<LinkedPackageSummary> linkedPackages
) {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    public ClientView {
        linkedPackageIds = linkedPackageIds == null ? List.of() : List.copyOf(linkedPackageIds);
        linkedPackages = linkedPackages == null ? List.of() : List.copyOf(linkedPackages);
    }

    public record LinkedPackageSummary(
            Long id,
            String name,
            boolean ready,
            int activeTemplateCount
    ) { }

    public record ContactInput(
            Long id,
            String name,
            String phone,
            String email
    ) { }

    public record ClientPage(
            List<ClientView> items,
            long total
    ) { }

    public static List<ContactInput> validateContacts(List<ContactInput> contacts) {
        if (contacts == null) {
            return null;
        }
        var errors = new LinkedHashMap<String, String>();
        var normalized = new java.util.ArrayList<ContactInput>(contacts.size());
        var seenIds = new java.util.HashSet<Long>();
        for (int i = 0; i < contacts.size(); i++) {
            var item = contacts.get(i);
            if (item == null) {
                errors.put("contacts[" + i + "]", "El contacto es obligatorio.");
                continue;
            }
            if (item.id() != null) {
                if (item.id() <= 0) {
                    errors.put("contacts[" + i + "].id", "El identificador del contacto debe ser positivo.");
                } else if (!seenIds.add(item.id())) {
                    errors.put("contacts[" + i + "].id", "No repitas el mismo contacto.");
                }
            }
            String name = item.name() == null ? "" : item.name().trim();
            String phone = item.phone() == null ? "" : item.phone().trim();
            String email = item.email() == null ? "" : item.email().trim();
            InputRules.requiredText(errors, "contacts[" + i + "].name", name, 150);
            InputRules.requiredText(errors, "contacts[" + i + "].phone", phone, 50);
            InputRules.requiredText(errors, "contacts[" + i + "].email", email, 255);
            if (!errors.containsKey("contacts[" + i + "].email") && !validEmail(email)) {
                errors.put("contacts[" + i + "].email", "Indica un correo electrónico válido.");
            }
            normalized.add(new ContactInput(item.id(), name, phone, email));
        }
        InputRules.rejectErrors(errors);
        return List.copyOf(normalized);
    }

    public static void applyContacts(Client client, List<ContactInput> normalizedContacts) {
        if (normalizedContacts == null) {
            return;
        }
        var existingById = new LinkedHashMap<Long, ClientContact>();
        for (var existing : client.getContacts()) {
            if (existing.getId() != null) {
                existingById.put(existing.getId(), existing);
            }
        }
        var updated = new java.util.ArrayList<ClientContact>(normalizedContacts.size());
        for (int i = 0; i < normalizedContacts.size(); i++) {
            var input = normalizedContacts.get(i);
            if (input.id() != null) {
                var existing = existingById.get(input.id());
                if (existing == null) {
                    throw new com.brica.server.shared.validation.domain.InvalidDataException(
                            java.util.Map.of("contacts[" + i + "].id", "El contacto no pertenece a este cliente."));
                }
                existing.update(input.name(), input.phone(), input.email());
                updated.add(existing);
            } else {
                updated.add(new ClientContact(client, input.name(), input.phone(), input.email()));
            }
        }
        client.replaceContacts(updated);
    }

    private static boolean validEmail(String email) {
        return email.chars().noneMatch(ch -> ch < 32 || ch == 127)
                && EMAIL_PATTERN.matcher(email).matches();
    }
}
