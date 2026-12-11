package kr.jeongchongmu.moderation.service;

import java.util.*;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.moderation.dto.ModerationReportRequest;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class ModerationService {
 private final AccountDataRepository accounts;private final JdbcTemplate jdbc;private final ObjectMapper mapper;private final SharedGroupService sharing;private final ServiceAccess access;
 public ModerationService(JdbcTemplate jdbc,ObjectMapper mapper,SharedGroupService sharing,ServiceAccess access,AccountDataRepository accounts){this.accounts=accounts;this.jdbc=jdbc;this.mapper=mapper;this.sharing=sharing;this.access=access;}
 public static void lockPair(JdbcTemplate jdbc,String user,String target){jdbc.queryForList("SELECT id FROM `user` WHERE id IN (?,?) ORDER BY id FOR UPDATE",String.class,user,target);}
 public static void requireInteraction(JdbcTemplate jdbc,String user,String target){lockPair(jdbc,user,target);if(!jdbc.queryForList("SELECT user_id FROM user_block WHERE (user_id=? AND target_user_id=?) OR (user_id=? AND target_user_id=?)",String.class,user,target,target,user).isEmpty())throw ServiceValues.error(HttpStatus.FORBIDDEN,"이 회원과 새 요청을 주고받을 수 없어요.");}
 String target(String user,String group,String member){
  sharing.detail(user,group);
  var owner=jdbc.queryForMap("SELECT owner_user_id,owner_member_id FROM shared_group WHERE id=?",group);
  if(member.equals(owner.get("owner_member_id")))return (String)owner.get("owner_user_id");
  var targets=jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND member_id=?",String.class,group,member);
  if(targets.isEmpty())throw ServiceValues.error(HttpStatus.BAD_REQUEST,"계정에 연결된 모임원을 선택해 주세요.");return targets.getFirst();
 }

 @Transactional public String report(String user,ModerationReportRequest r){
  UserRepository.requireActive(jdbc,user);
  if(r==null||r.reason()==null||!Set.of("harassment","privacy","spam","inappropriate","fraud","other").contains(r.reason()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"신고 사유를 선택해 주세요.");
  var event=sharing.detail(user,r.groupId());
  if(r.memberId()!=null&&!r.memberId().isBlank()&&!has(event.path("people"),r.memberId()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"신고 대상을 확인해 주세요.");
  if(r.expenseId()!=null&&!r.expenseId().isBlank()&&!has(event.path("expenses"),r.expenseId()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"신고할 지출을 확인해 주세요.");
  jdbc.queryForObject("SELECT id FROM `user` WHERE id=? FOR UPDATE",String.class,user);
  String key=ServiceValues.text(r.requestId(),80,"요청 번호");var old=jdbc.queryForList("SELECT id FROM moderation_report WHERE user_id=? AND idempotency_key=?",String.class,user,key);if(!old.isEmpty())return old.getFirst();
  if(jdbc.queryForObject("SELECT COUNT(*) FROM moderation_report WHERE user_id=? AND created_at>?",Integer.class,user,ServiceValues.now().minusHours(1))>=10)throw ServiceValues.error(HttpStatus.TOO_MANY_REQUESTS,"신고는 한 시간에 10건까지 접수할 수 있어요.");
  var context=new LinkedHashMap<String,Object>();context.put("groupName",event.path("name").asText());for(var person:event.path("people"))if(person.path("id").asText().equals(r.memberId()))context.put("memberName",person.path("name").asText());for(var expense:event.path("expenses"))if(expense.path("id").asText().equals(r.expenseId()))context.put("expense",Map.of("name",expense.path("name").asText(),"memo",expense.path("memo").asText()));
  String contextJson=mapper.writeValueAsString(context);if(contextJson.length()>5000)contextJson=mapper.writeValueAsString(Map.of("groupName",event.path("name").asText().substring(0,Math.min(200,event.path("name").asText().length()))));
  String id=ServiceValues.id();jdbc.update("INSERT INTO moderation_report(id,user_id,group_id,member_id,expense_id,reason,detail,status,idempotency_key,context_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'received',?,?,?,?)",id,user,r.groupId(),r.memberId(),r.expenseId(),r.reason(),ServiceValues.text(r.detail(),3000,"신고 내용"),key,contextJson,ServiceValues.now(),ServiceValues.now());return id;
 }
 private boolean has(JsonNode array,String id){for(var n:array)if(id.equals(n.path("id").asText()))return true;return false;}
 public List<Map<String,Object>> reports(String user){
  var reports=jdbc.queryForList("SELECT id,reason,status,resolution,created_at,updated_at,context_json FROM moderation_report WHERE user_id=? ORDER BY created_at DESC LIMIT 200",user);
  for(var report:reports){
   Object snapshot=report.remove("context_json");
   try{
    var context=mapper.readTree(String.valueOf(snapshot));
    String group=context.path("groupName").asText("");
    String member=context.path("memberName").asText(""),expense=context.path("expense").path("name").asText("");
    if(!group.isBlank())report.put("groupName",group);
    if(!member.isBlank())report.put("targetName",member);
    else if(!expense.isBlank())report.put("targetName",expense);
    else if(!group.isBlank())report.put("targetName",group);
   }catch(RuntimeException ignored){/* Legacy reports without a readable snapshot still show their status. */}
  }
  return reports;
 }
 public List<Map<String,Object>> blocks(String user){return jdbc.queryForList("SELECT b.target_user_id AS id,u.nickname,b.created_at FROM user_block b JOIN `user` u ON u.id=b.target_user_id WHERE b.user_id=? ORDER BY b.created_at DESC",user);}
 @Transactional public void block(String user,String group,String member,String friendId){
  UserRepository.requireActive(jdbc,user);
  String target;
  if(friendId!=null){var targets=jdbc.queryForList("SELECT CASE WHEN user_low=? THEN user_high ELSE user_low END FROM member_friendship WHERE id=? AND (user_low=? OR user_high=?)",String.class,user,friendId,user,user);if(targets.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"친구를 찾을 수 없어요.");target=targets.getFirst();}
  else target=target(user,group,ServiceValues.text(member,128,"모임원"));
  if(user.equals(target))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"본인은 차단할 수 없어요.");
  lockPair(jdbc,user,target);
  jdbc.update("INSERT INTO user_block(user_id,target_user_id,created_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE user_id=user_id",user,target,ServiceValues.now());
  jdbc.update("DELETE FROM member_friendship WHERE (user_low=? AND user_high=?) OR (user_low=? AND user_high=?)",user,target,target,user);
  jdbc.update("UPDATE group_invitation i JOIN shared_group g ON g.id=i.group_id SET i.status='revoked',i.responded_at=? WHERE i.status='pending' AND ((g.owner_user_id=? AND i.target_user_id=?) OR (g.owner_user_id=? AND i.target_user_id=?))",ServiceValues.now(),user,target,target,user);
 }
 @Transactional public void redact(String admin,String reportId){
  var reports=jdbc.queryForList("SELECT * FROM moderation_report WHERE id=?",reportId);if(reports.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"신고를 찾을 수 없어요.");var report=reports.getFirst();
  var targets=jdbc.queryForList("SELECT owner_user_id,event_id FROM shared_group WHERE id=?",report.get("group_id"));if(targets.isEmpty())throw ServiceValues.error(HttpStatus.CONFLICT,"현재 모임을 찾을 수 없어요.");var target=targets.getFirst();String owner=(String)target.get("owner_user_id");accounts.lock(owner);
  var current=jdbc.queryForMap("SELECT owner_user_id,event_id FROM shared_group WHERE id=? FOR UPDATE",report.get("group_id"));if(!current.equals(target))throw ServiceValues.error(HttpStatus.CONFLICT,"총무가 바뀌었어요. 신고를 다시 불러와 주세요.");
  for(var row:jdbc.queryForList("SELECT revision,payload FROM account_data WHERE user_id=?",owner)){var data=mapper.readTree((String)row.get("payload"));for(var event:data.path("events"))if(target.get("event_id").equals(event.path("id").asText())){
   String member=(String)report.get("member_id"),expense=(String)report.get("expense_id");
   if(member!=null&&!member.isBlank())for(var p:event.path("people"))if(member.equals(p.path("id").asText()))((tools.jackson.databind.node.ObjectNode)p).put("name","표시 제한된 이름");
   if(expense!=null&&!expense.isBlank())for(var e:event.path("expenses"))if(expense.equals(e.path("id").asText())){var object=(tools.jackson.databind.node.ObjectNode)e;object.put("name","표시 제한된 지출");object.remove(List.of("memo","note"));for(var item:e.path("items"))if(item instanceof tools.jackson.databind.node.ObjectNode value&&value.has("name"))value.put("name","표시 제한된 항목");}
   if((member==null||member.isBlank())&&(expense==null||expense.isBlank()))((tools.jackson.databind.node.ObjectNode)event).put("name","표시 제한된 모임");
  }jdbc.update("UPDATE account_data SET payload=? WHERE user_id=? AND revision=?",mapper.writeValueAsString(data),owner,row.get("revision"));}
  accounts.write(owner,accounts.document(owner));access.audit(admin,"report.redact",reportId);
 }
 public void unblock(String user,String target){jdbc.update("DELETE FROM user_block WHERE user_id=? AND target_user_id=?",user,target);}
 @Transactional public void resolve(String admin,String id,String status,String resolution){
  if(status==null||!Set.of("received","processing","resolved").contains(status))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"처리 상태를 확인해 주세요.");
  String text=ServiceValues.text(resolution,3000,"처리 내용");var now=ServiceValues.now();if(jdbc.update("UPDATE moderation_report SET status=?,resolution=?,updated_at=?,resolved_at=CASE WHEN ?='resolved' THEN COALESCE(resolved_at,?) ELSE NULL END WHERE id=?",status,text,now,status,now,id)==0)throw ServiceValues.error(HttpStatus.NOT_FOUND,"신고를 찾을 수 없어요.");access.audit(admin,"report.resolve",id);
 }
 public static void filter(JdbcTemplate jdbc,ObjectMapper mapper,JsonNode data,String user){
  var settings=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='moderation'",String.class);if(settings.isEmpty())return;
  var words=mapper.readTree(settings.getFirst()).path("blockedWords");var old=jdbc.queryForList("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,user);
  Set<String> before=new HashSet<>(),after=new HashSet<>();if(!old.isEmpty())texts(mapper.readTree(old.getFirst()),before);texts(data,after);after.removeAll(before);
  for(String text:after)for(var word:words)if(!word.asText().isBlank()&&text.toLowerCase(Locale.ROOT).contains(word.asText().toLowerCase(Locale.ROOT)))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"모임 이름·멤버 이름·메모에 부적절한 표현이 포함되어 있어요.");
 }
 private static void texts(JsonNode node,Set<String> into){if(node.isArray())for(var value:node)texts(value,into);else if(node.isObject())for(String key:node.propertyNames()){var value=node.path(key);if(Set.of("name","memo","note","title").contains(key)&&value.isString())into.add(value.asText());else texts(value,into);}}
}
