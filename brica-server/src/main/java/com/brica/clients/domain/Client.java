
package com.brica.clients.domain;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Objects;

import com.brica.server.shared.validation.domain.InputRules;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

@Entity
@Table(name = "cliente")
public class Client {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_cliente")
    private Long id;

    @Column(name = "nombre", nullable = false, length = 255)
    private String name;

    @Column(name = "representante_legal", nullable = false, length = 255)
    private String legalRepresentative;

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    @jakarta.persistence.Version
    @Column(name = "revision", nullable = false)
    private Long revision;

    @Column(name = "document_name", length = 1000)
    private String documentName;

    @OneToMany(mappedBy = "client", cascade = CascadeType.ALL, orphanRemoval = true)
    @org.hibernate.annotations.BatchSize(size = 50)
    @OrderBy("id ASC")
    private List<ClientContact> contacts = new ArrayList<>();

    protected Client() {
    }

    public Client(String name, String legalRepresentative) {
        updateDetails(name, legalRepresentative);
    }

    public void updateDetails(
            String name,
            String legalRepresentative) {

        var errors = new LinkedHashMap<String, String>();

        InputRules.validClientName(errors, "name", name, 255);
        InputRules.requiredText(
                errors,
                "legalRepresentative",
                legalRepresentative,
                255
        );

        InputRules.rejectErrors(errors);

        this.name = name;
        this.legalRepresentative = legalRepresentative;
    }

    public void markDeleted(OffsetDateTime deletedAt) {
        this.deletedAt = Objects.requireNonNull(
                deletedAt,
                "La fecha de eliminación es obligatoria."
        );
    }

    public Long getId() {
        return id;
    }

    public Long getRevision() { return revision; }
    public String getDocumentName() { return documentName; }
    public void changeDocumentName(String value) {
        documentName = com.brica.server.shared.validation.domain.DocumentNameRules.normalize(value);
    }

    public String getName() {
        return name;
    }

    public String getLegalRepresentative() {
        return legalRepresentative;
    }

    public OffsetDateTime getDeletedAt() {
        return deletedAt;
    }

    public List<ClientContact> getContacts() {
        return Collections.unmodifiableList(contacts);
    }

    public void replaceContacts(List<ClientContact> updatedContacts) {
        contacts.clear();
        if (updatedContacts != null) {
            contacts.addAll(updatedContacts);
        }
    }
}
