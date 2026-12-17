package com.mottrix.common.error;

/**
 * A single field-level validation failure. The field path uses the same dotted
 * convention as the simulation engine, e.g. {@code engine.redlineRpm}.
 */
public record FieldViolation(String field, String code, String message) {
}
