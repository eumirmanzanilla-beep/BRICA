package com.brica.clients.domain;

import com.brica.server.shared.validation.domain.InvalidDataException;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ClientValidationTest {
    @Test
    void shouldValidateRequiredFieldsAndLengthsOutsideHttp() {
        var exception = assertThrows(InvalidDataException.class, () -> new Client(" ", null));
        assertTrue(exception.getErrors().containsKey("name"));
        assertTrue(exception.getErrors().containsKey("legalRepresentative"));
        assertThrows(InvalidDataException.class, () -> new Client("a".repeat(256), "Representante"));
    }

    @Test
    void shouldAcceptLegibleClientNamesAndRejectOtherPunctuationOrInvalidStarts() {
        for (String valid : new String[]{
                "Constructora Álamo - Norte_2",
                "Constructora.SA",
                "Constructora, SA",
                "Constructora Norte, S.A. de C.V."}) {
            assertDoesNotThrow(() -> new Client(valid, "Representante"), valid);
        }
        for (String invalid : new String[]{"2 Constructora", "_Constructora", "-Constructora",
                " Constructora", "Constructora; SA"}) {
            assertThrows(InvalidDataException.class, () -> new Client(invalid, "Representante"), invalid);
        }
    }
}
