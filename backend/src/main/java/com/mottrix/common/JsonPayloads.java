package com.mottrix.common;

import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Small boundary helper for the JSON snapshot columns. The engine owns the
 * payload shape; the backend only stores and returns it without inventing or
 * reshaping values.
 */
@Component
public class JsonPayloads {

    private final ObjectMapper objectMapper;

    public JsonPayloads(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String write(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(node);
        } catch (Exception exception) {
            throw new IllegalStateException("The JSON payload could not be serialized.", exception);
        }
    }

    public JsonNode read(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception exception) {
            throw new IllegalStateException("A stored JSON payload could not be read.", exception);
        }
    }

    public JsonNode valueOf(Object value) {
        return value == null ? null : objectMapper.valueToTree(value);
    }

    public ObjectNode objectNode() {
        return objectMapper.createObjectNode();
    }

    public int utf8Bytes(JsonNode node) {
        String json = write(node);
        return json == null ? 0 : json.getBytes(StandardCharsets.UTF_8).length;
    }
}
