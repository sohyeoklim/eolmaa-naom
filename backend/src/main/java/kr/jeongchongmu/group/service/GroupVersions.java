package kr.jeongchongmu.group.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Content versions ignore unrelated account edits and JSON object key order. */
final class GroupVersions {
    private GroupVersions() {}

    static String of(String owner, JsonNode event, ObjectMapper mapper) {
        try {
            String content = owner + "\n" + canonical(event, mapper);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }

    private static JsonNode canonical(JsonNode node, ObjectMapper mapper) {
        if (node.isObject()) {
            var result = mapper.createObjectNode();
            node.propertyNames().stream().sorted().forEach(name -> result.set(name, canonical(node.path(name), mapper)));
            return result;
        }
        if (node.isArray()) {
            var result = mapper.createArrayNode();
            for (var child : node) result.add(canonical(child, mapper));
            return result;
        }
        return node;
    }
}
