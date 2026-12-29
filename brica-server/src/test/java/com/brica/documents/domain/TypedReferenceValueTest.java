package com.brica.documents.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TypedReferenceValueTest {
    @Test void resolvesDatesInSpanishAndReportsInvalidInput() {
        var field = new ReferenceField("FECHA", "Fecha", ReferenceAttribute.WORK_START_DATE);
        assertEquals("16 de julio del 2005", ReferenceValue.resolve(field, LocalDate.of(2005, 7, 16)).textValue());
        assertEquals("16 de julio del 2005", ReferenceValue.resolve(field, "16/07/2005").textValue());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "31/02/2026").status());
        assertEquals(ResolutionStatus.MISSING, ReferenceValue.resolve(field, " ").status());
    }
    @Test void keepsPreciseAmountAndSeparatePresentation() {
        var field = new ReferenceField("MONTO", "Monto", ReferenceAttribute.WORK_CONTRACTED_AMOUNT);
        var value = ReferenceValue.resolve(field, new BigDecimal("1.186"));
        assertEquals("1.186", value.textValue());
        assertEquals("1.19", value.presentationValue());
        assertEquals(ResolutionStatus.PRESENT, ReferenceValue.resolve(field, BigDecimal.ZERO).status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "NaN").status());
    }

    @Test void resolvesNumbersWithoutAmountRoundingAndValidatesEdges() {
        var field = ReferenceField.additional("PLAZO", "Plazo", ReferenceDataType.NUMBER);
        var integer = ReferenceValue.resolve(field, 45);
        assertEquals(ResolutionStatus.PRESENT, integer.status());
        assertEquals("45", integer.textValue());
        assertEquals("45", integer.presentationValue());

        var decimal = ReferenceValue.resolve(field, " 45.125 ");
        assertEquals(ResolutionStatus.PRESENT, decimal.status());
        assertEquals("45.125", decimal.textValue());
        assertEquals("45.125", decimal.presentationValue());

        var bigDecimal = ReferenceValue.resolve(field, new BigDecimal("120.50"));
        assertEquals("120.50", bigDecimal.textValue());

        assertEquals(ResolutionStatus.MISSING, ReferenceValue.resolve(field, "   ").status());
        assertEquals(ResolutionStatus.MISSING, ReferenceValue.resolve(field, null).status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "abc").status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, Double.NaN).status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, Double.POSITIVE_INFINITY).status());
    }

    @Test void resolvesEmailsAndRejectsMalformedOrNonTextValues() {
        var field = ReferenceField.additional("CORREO", "Correo", ReferenceDataType.EMAIL);
        var valid = ReferenceValue.resolve(field, "  contacto@brica.mx  ");
        assertEquals(ResolutionStatus.PRESENT, valid.status());
        assertEquals("contacto@brica.mx", valid.textValue());
        assertEquals("contacto@brica.mx", valid.presentationValue());

        assertEquals(ResolutionStatus.MISSING, ReferenceValue.resolve(field, " ").status());
        assertEquals(ResolutionStatus.MISSING, ReferenceValue.resolve(field, null).status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "sin-arroba.mx").status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "usuario@sin-dominio").status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, "con espacio@brica.mx").status());
        assertEquals(ResolutionStatus.INVALID, ReferenceValue.resolve(field, 12345).status());
    }
}
