package kr.jeongchongmu.notification.service;

import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationSettings {
 private final JdbcTemplate jdbc;
 public static final List<String> FIELDS=List.of("invitation","group_change","settlement_request","settlement_complete","reminder","service_notice");
 public NotificationSettings(JdbcTemplate jdbc){this.jdbc=jdbc;}
 public Map<String,Object> get(String user){var rows=jdbc.queryForList("SELECT * FROM user_notification_setting WHERE user_id=?",user);var result=new LinkedHashMap<String,Object>();for(String field:FIELDS)result.put(field,rows.isEmpty()||ServiceValues.bool(rows.getFirst().get(field)));return result;}
 @Transactional public void save(String user,Map<String,Boolean> values){
  UserRepository.requireActive(jdbc,user);
  if(values==null||!values.keySet().equals(new HashSet<>(FIELDS))||values.values().stream().anyMatch(Objects::isNull))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"알림 설정을 확인해 주세요.");
  jdbc.update("INSERT INTO user_notification_setting(user_id,invitation,group_change,settlement_request,settlement_complete,reminder,service_notice,updated_at) VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE invitation=VALUES(invitation),group_change=VALUES(group_change),settlement_request=VALUES(settlement_request),settlement_complete=VALUES(settlement_complete),reminder=VALUES(reminder),service_notice=VALUES(service_notice),updated_at=VALUES(updated_at)",user,values.get("invitation"),values.get("group_change"),values.get("settlement_request"),values.get("settlement_complete"),values.get("reminder"),values.get("service_notice"),ServiceValues.now());
  // A disabled category also cancels deliveries that were already queued.
  var disabled=new ArrayList<String>();for(var entry:values.entrySet())if(!entry.getValue())disabled.addAll(kinds(entry.getKey()));
  for(String kind:disabled)jdbc.update("DELETE FROM notification_push WHERE notification_id IN (SELECT id FROM account_notification WHERE user_id=? AND kind=?)",user,kind);
 }
 static List<String> kinds(String field){return switch(field){case "invitation"->List.of("invitation");case "group_change"->List.of("member_joined","interim_changed","owner_transferred","disconnect_requested","disconnect_resolved");case "settlement_request"->List.of("final_requested","interim_requested","payment_confirmed","payment_voided","ready_to_finalize");case "settlement_complete"->List.of("settlement_finalized");case "reminder"->List.of("settlement_reminder");default->List.of("service_notice");};}
 static String category(String kind){for(String field:FIELDS)if(kinds(field).contains(kind))return field;return "group_change";}
 public static boolean allowed(JdbcTemplate jdbc,String user,String kind){var rows=jdbc.queryForList("SELECT "+category(kind)+" AS enabled FROM user_notification_setting WHERE user_id=?",user);return rows.isEmpty()||ServiceValues.bool(rows.getFirst().get("enabled"));}
}

