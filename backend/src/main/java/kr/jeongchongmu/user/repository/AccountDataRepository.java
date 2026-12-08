package kr.jeongchongmu.user.repository;

import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.user.dto.AccountDataChanged;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Versioned account documents. The caller owns the transaction and its ordered account locks. */
@Repository
public class AccountDataRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final ApplicationEventPublisher events;

    public AccountDataRepository(JdbcTemplate jdbc, ObjectMapper mapper, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.events = events;
    }

    public Map<String,Object> latest(String user) {
        var rows = jdbc.query("SELECT revision,payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",
            (rs,n) -> Map.<String,Object>of("revision",rs.getLong(1),"data",mapper.readTree(rs.getString(2))),user);
        return rows.isEmpty() ? Map.of("revision",0L,"data",emptyDocument()) : rows.getFirst();
    }

    public JsonNode document(String user) { return document(user,false); }
    public JsonNode document(String user, boolean current) {
        var rows = jdbc.queryForList("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1" + (current ? " FOR UPDATE" : ""),String.class,user);
        return rows.isEmpty() ? emptyDocument() : mapper.readTree(rows.getFirst());
    }

    public long lock(String user) {
        jdbc.update("INSERT INTO account_data_head(user_id,revision) VALUES (?,0) ON DUPLICATE KEY UPDATE user_id=user_id",user);
        return jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=? FOR UPDATE",Long.class,user);
    }

    public void write(String user, JsonNode document) {
        long revision = jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Long.class,user) + 1;
        save(user,revision,mapper.writeValueAsString(document));
    }

    public void save(String user, long revision, String payload) {
        // A deleted/transferred event must not survive in the former owner's older snapshots.
        var before=document(user);var after=mapper.readTree(payload);var removed=new HashSet<String>();
        for(var event:before.path("events"))removed.add(event.path("id").asText());
        for(var event:after.path("events"))removed.remove(event.path("id").asText());
        if(!removed.isEmpty())for(var row:jdbc.queryForList("SELECT revision,payload FROM account_data WHERE user_id=?",user)){
            var previous=mapper.readTree((String)row.get("payload"));var kept=mapper.createArrayNode();boolean changed=false;
            for(var event:previous.path("events"))if(removed.contains(event.path("id").asText()))changed=true;else kept.add(event);
            if(changed&&previous instanceof tools.jackson.databind.node.ObjectNode object){
                object.set("events",kept);jdbc.update("UPDATE account_data SET payload=? WHERE user_id=? AND revision=?",mapper.writeValueAsString(object),user,row.get("revision"));
            }
        }
        jdbc.update("INSERT INTO account_data(user_id,revision,payload,created_at) VALUES (?,?,?,?)",user,revision,payload,ServiceValues.now());
        jdbc.update("UPDATE account_data_head SET revision=? WHERE user_id=?",revision,user);
        events.publishEvent(new AccountDataChanged(user));
    }

    private JsonNode emptyDocument() {
        return mapper.valueToTree(Map.of("friends",List.of(),"groups",List.of(),"events",List.of()));
    }
}
