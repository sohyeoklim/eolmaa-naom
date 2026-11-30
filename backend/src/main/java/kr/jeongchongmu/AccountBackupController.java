package kr.jeongchongmu;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** 로그인한 회원별 백업의 저장과 조회를 관리한다. */
@RestController
@RequestMapping("/api/account-backups")
@CrossOrigin(origins={"http://localhost:8081","http://127.0.0.1:8081","http://localhost:8082","http://127.0.0.1:8082"})
public class AccountBackupController {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final AuthService auth;

    public AccountBackupController(JdbcTemplate jdbc, ObjectMapper mapper, AuthService auth) {
        this.jdbc = jdbc; this.mapper = mapper; this.auth = auth;
    }

    private String user(String authorization) {
        return (String) auth.me(authorization).get("id");
    }

    public record BackupRequest(Long expectedRevision, JsonNode data) {}

    @GetMapping
    public Map<String, Object> get(@RequestHeader(value="Authorization", required=false) String authorization) {
        String userId = user(authorization);
        List<Map<String, Object>> rows = jdbc.query(
            "SELECT revision,payload FROM account_backups WHERE user_id=? ORDER BY revision DESC LIMIT 1",
            (rs, n) -> Map.of("revision", rs.getLong(1), "data", mapper.readTree(rs.getString(2))), userId);
        return rows.isEmpty() ? Map.of("revision", 0, "data", Map.of("friends", List.of(), "groups", List.of(), "events", List.of())) : rows.get(0);
    }

    @PostMapping
    @Transactional
    public Map<String, Object> save(@RequestHeader(value="Authorization", required=false) String authorization,
                                    @RequestBody BackupRequest request) {
        String userId = user(authorization);
        JsonNode data = request.data();
        if (request.expectedRevision() == null || request.expectedRevision() < 0 || data == null || !data.isObject()
                || !data.path("friends").isArray() || !data.path("groups").isArray() || !data.path("events").isArray())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid backup data");
        String payload = mapper.writeValueAsString(data);
        if (payload.getBytes(StandardCharsets.UTF_8).length > 5_000_000)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Backup too large");
        jdbc.update("INSERT INTO account_backup_heads(user_id,revision) VALUES (?,0) ON DUPLICATE KEY UPDATE user_id=user_id", userId);
        Long current = jdbc.queryForObject("SELECT revision FROM account_backup_heads WHERE user_id=? FOR UPDATE", Long.class, userId);
        if (!request.expectedRevision().equals(current))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Backup changed");
        long revision = Math.addExact(current, 1);
        jdbc.update("INSERT INTO account_backups(user_id,revision,payload,created_at) VALUES (?,?,?,?)",
            userId, revision, payload, LocalDateTime.now(ZoneOffset.UTC));
        jdbc.update("UPDATE account_backup_heads SET revision=? WHERE user_id=?", revision, userId);
        return Map.of("revision", revision);
    }
}
