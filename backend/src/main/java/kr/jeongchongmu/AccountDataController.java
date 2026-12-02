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

/** 소유자는 요청값이 아닌 인증 토큰으로 결정한다. 모든 읽기·쓰기에 소유자 조건을 적용한다. */
@RestController
@RequestMapping("/api/account-data")
@CrossOrigin(origins={"http://localhost:8081","http://127.0.0.1:8081","http://localhost:8082","http://127.0.0.1:8082","http://localhost:8083","http://127.0.0.1:8083"})
public class AccountDataController {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final AuthService auth;
    private final SharedGroupService sharing;
    public AccountDataController(JdbcTemplate jdbc, ObjectMapper mapper, AuthService auth, SharedGroupService sharing) {
        this.jdbc=jdbc; this.mapper=mapper; this.auth=auth; this.sharing=sharing;
    }
    public record SaveRequest(Long expectedRevision, JsonNode data) {}

    @GetMapping
    public Map<String,Object> get(@RequestHeader(value="Authorization",required=false) String authorization) {
        String userId=(String)auth.me(authorization).get("id");
        var rows=jdbc.query("SELECT revision,payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",
            (rs,n)->Map.of("revision",rs.getLong(1),"data",mapper.readTree(rs.getString(2))),userId);
        if (rows.isEmpty()) return Map.of("revision",0,"data",Map.of("friends",List.of(),"groups",List.of(),"events",List.of()));
        var record = rows.getFirst();
        sharing.prepareOwnerReminders(userId, (JsonNode) record.get("data"));
        return record;
    }

    @PostMapping
    @Transactional
    public Map<String,Object> save(@RequestHeader(value="Authorization",required=false) String authorization,
            @RequestBody SaveRequest request) {
        String userId=(String)auth.me(authorization).get("id");
        JsonNode data=request.data();
        if(request.expectedRevision()==null || request.expectedRevision()<0 || data==null || !data.isObject() ||
                !data.path("friends").isArray() || !data.path("groups").isArray() || !data.path("events").isArray())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid account data");
        String payload=mapper.writeValueAsString(data);
        if(payload.getBytes(StandardCharsets.UTF_8).length>5_000_000)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Account data too large");
        jdbc.update("INSERT INTO account_data_head(user_id,revision) VALUES (?,0) ON DUPLICATE KEY UPDATE user_id=user_id",userId);
        Long current=jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=? FOR UPDATE",Long.class,userId);
        if(!request.expectedRevision().equals(current))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Account data changed");
        sharing.validateOwnedData(userId,data);
        sharing.processAccountChanges(userId, data, current);
        sharing.inviteNewEventFriends(userId, data, current);
        long revision=Math.addExact(current,1);
        jdbc.update("INSERT INTO account_data(user_id,revision,payload,created_at) VALUES (?,?,?,?)",userId,revision,payload,LocalDateTime.now(ZoneOffset.UTC));
        jdbc.update("UPDATE account_data_head SET revision=? WHERE user_id=?",revision,userId);
        return Map.of("revision",revision);
    }
}
