package kr.jeongchongmu;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@RestController
@ConditionalOnProperty(name="app.legacy-backup-enabled", havingValue="true")
@RequestMapping("/api/backup")
@CrossOrigin(origins={"http://localhost:8081", "http://127.0.0.1:8081", "http://localhost:8082", "http://127.0.0.1:8082"})
public class BackupController {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final TransactionTemplate transactions;
    private final byte[] token;
    public BackupController(JdbcTemplate jdbc, ObjectMapper mapper, TransactionTemplate transactions, @Value("${app.dev-token}") String token) {
        if (token.length() < 24) throw new IllegalStateException("Set JEONGCHONGMU_DEV_TOKEN to at least 24 characters.");
        this.jdbc = jdbc; this.mapper = mapper; this.transactions = transactions; this.token = token.getBytes(StandardCharsets.UTF_8);
    }
    private void authenticate(String authorization) {
        byte[] given = (authorization != null && authorization.startsWith("Bearer ") ? authorization.substring(7) : "").getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(token, given)) throw new ApiFailure(HttpStatus.UNAUTHORIZED, "Unauthorized");
    }
    @GetMapping
    public Map<String,Object> get(@RequestHeader(value="Authorization",required=false) String authorization) {
        authenticate(authorization);
        List<Map<String,Object>> rows = jdbc.query("SELECT revision, payload FROM backup_history ORDER BY revision DESC LIMIT 1", (rs,n) -> Map.of("revision",rs.getLong(1),"data",mapper.readTree(rs.getString(2))));
        return rows.isEmpty() ? Map.of("revision", 0, "data", Map.of("friends",List.of(),"groups",List.of(),"events",List.of())) : rows.get(0);
    }
    public record BackupRequest(Long expectedRevision, JsonNode data) {}
    @PostMapping
    public synchronized ResponseEntity<?> save(@RequestHeader(value="Authorization",required=false) String authorization, @RequestBody BackupRequest request) {
        authenticate(authorization);
        if (request.expectedRevision() == null || request.data() == null || !request.data().isObject() || !request.data().path("friends").isArray() || !request.data().path("groups").isArray() || !request.data().path("events").isArray()) throw new ApiFailure(HttpStatus.BAD_REQUEST,"Invalid backup data");
        String payload = mapper.writeValueAsString(request.data());
        if (payload.getBytes(StandardCharsets.UTF_8).length > 5_000_000) throw new ApiFailure(HttpStatus.PAYLOAD_TOO_LARGE,"Backup too large");
        return transactions.execute(status -> {
            Long current = jdbc.queryForObject("SELECT COALESCE(MAX(revision), 0) FROM backup_history",Long.class);
            if (!request.expectedRevision().equals(current)) throw new ApiFailure(HttpStatus.CONFLICT,"Backup changed; fetch the current revision first");
            jdbc.update("INSERT INTO backup_history(payload) VALUES (?)", payload);
            Long revision = jdbc.queryForObject("SELECT MAX(revision) FROM backup_history",Long.class);
            return ResponseEntity.ok(Map.of("revision",revision));
        });
    }
    @ResponseStatus
    static class ApiFailure extends RuntimeException {
        final HttpStatus status;
        ApiFailure(HttpStatus status,String message) { super(message); this.status=status; }
    }
    @ExceptionHandler(ApiFailure.class)
    ResponseEntity<?> failure(ApiFailure e) { return ResponseEntity.status(e.status).body(Map.of("error", e.getMessage())); }
}
