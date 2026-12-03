package kr.jeongchongmu.user.service;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.moderation.service.ModerationService;
import kr.jeongchongmu.user.dto.AccountDataSaveRequest;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Account-data use cases keep validation, sharing changes, and revision writes in one transaction. */
@Service
public class AccountDataService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final AuthService auth;
    private final SharedGroupService sharing;
    private final AccountDataRepository accounts;

    public AccountDataService(JdbcTemplate jdbc,ObjectMapper mapper,AuthService auth,SharedGroupService sharing,AccountDataRepository accounts) {
        this.jdbc=jdbc; this.mapper=mapper; this.auth=auth; this.sharing=sharing; this.accounts=accounts;
    }

    public Map<String,Object> get(String authorization) {
        String user=(String)auth.me(authorization).get("id");
        var record=accounts.latest(user);
        sharing.prepareOwnerReminders(user,(JsonNode)record.get("data"));
        return record;
    }

    @Transactional
    public Map<String,Object> save(String authorization,AccountDataSaveRequest request) {
        String user=(String)auth.me(authorization).get("id");
        JsonNode data=request.data();
        LegalService.requirePostingConsent(jdbc,user);
        if(request.expectedRevision()==null||request.expectedRevision()<0||data==null||!data.isObject()
                ||!data.path("friends").isArray()||!data.path("groups").isArray()||!data.path("events").isArray())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid account data");
        String payload=mapper.writeValueAsString(data);
        if(payload.getBytes(StandardCharsets.UTF_8).length>5_000_000)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Account data too large");
        long current=accounts.lock(user);
        UserRepository.requireActive(jdbc,user);
        if(request.expectedRevision()!=current)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Account data changed");
        sharing.validateOwnedData(user,data);
        ModerationService.filter(jdbc,mapper,data,user);
        sharing.processAccountChanges(user,data,current);
        sharing.inviteNewEventFriends(user,data,current);
        long revision=Math.addExact(current,1);
        accounts.save(user,revision,payload);
        return Map.of("revision",revision);
    }
}
