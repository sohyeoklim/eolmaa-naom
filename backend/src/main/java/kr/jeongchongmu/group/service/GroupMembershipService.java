package kr.jeongchongmu.group.service;

import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.*;

@Service
public class GroupMembershipService {
 private final AccountDataRepository accounts;private final JdbcTemplate jdbc;private final ObjectMapper mapper;private final SharedGroupService sharing;private final GroupNotifications notifications;
 public GroupMembershipService(JdbcTemplate jdbc,ObjectMapper mapper,SharedGroupService sharing,GroupNotifications notifications,AccountDataRepository accounts){this.accounts=accounts;this.jdbc=jdbc;this.mapper=mapper;this.sharing=sharing;this.notifications=notifications;}
 public List<JsonNode> archives(String user){return jdbc.query("SELECT payload FROM user_group_archive WHERE user_id=? ORDER BY left_at DESC",(rs,n)->mapper.readTree(rs.getString(1)),user);}
 @Transactional public void leave(String user,String id){
  var groups=jdbc.queryForList("SELECT * FROM shared_group WHERE id=?",id);if(groups.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"모임을 찾을 수 없어요.");
  var group=groups.getFirst();accounts.lock((String)group.get("owner_user_id"));
  UserRepository.requireActive(jdbc,user);
  if(user.equals(group.get("owner_user_id")))throw ServiceValues.error(HttpStatus.CONFLICT,"총무 권한을 이전한 뒤 나갈 수 있어요. 회원 탈퇴는 별도 삭제 요청으로 접수할 수 있어요.");
  var existing=jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=? FOR UPDATE",String.class,id,user);
  if(existing.isEmpty()){if(!jdbc.queryForList("SELECT group_id FROM user_group_archive WHERE user_id=? AND group_id=?",String.class,user,id).isEmpty())return;throw ServiceValues.error(HttpStatus.NOT_FOUND,"참여 중인 모임을 찾을 수 없어요.");}
  var snapshot=sharing.detail(user,id);((ObjectNode)snapshot).put("leftAt",ServiceValues.now().toString()+"Z");
  jdbc.update("INSERT INTO user_group_archive(user_id,group_id,payload,left_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),left_at=VALUES(left_at)",user,id,mapper.writeValueAsString(snapshot),ServiceValues.now());
  jdbc.update("DELETE FROM settlement_reminder WHERE user_id=? AND group_id=?",user,id);
  sharing.removeMember((String)group.get("owner_user_id"),id,user);
 }
 public List<Map<String,Object>> successors(String user,String id){if(jdbc.queryForList("SELECT id FROM shared_group WHERE id=? AND owner_user_id=?",String.class,id,user).isEmpty())throw ServiceValues.error(HttpStatus.FORBIDDEN,"총무만 인계 대상을 조회할 수 있어요.");return jdbc.queryForList("SELECT m.member_id,u.nickname FROM shared_group_member m JOIN `user` u ON u.id=m.user_id WHERE m.group_id=? AND u.deleted_at IS NULL ORDER BY m.joined_at,m.member_id",id);}
 @Transactional public void transfer(String user,String id,String member){
  var rows=jdbc.queryForList("SELECT * FROM shared_group WHERE id=? AND owner_user_id=?",id,user);if(rows.isEmpty())throw ServiceValues.error(HttpStatus.FORBIDDEN,"총무만 권한을 이전할 수 있어요.");
  var targets=jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND member_id=?",String.class,id,member);if(targets.isEmpty())throw ServiceValues.error(HttpStatus.BAD_REQUEST,"현재 참여 중인 모임원을 선택해 주세요.");String target=targets.getFirst();
  var order=new TreeSet<>(List.of(user,target));for(String u:order)accounts.lock(u);
  for(String u:order)UserRepository.requireActive(jdbc,u);
  var locked=jdbc.queryForMap("SELECT * FROM shared_group WHERE id=? FOR UPDATE",id);if(!user.equals(locked.get("owner_user_id")))throw ServiceValues.error(HttpStatus.CONFLICT,"총무가 변경됐어요. 다시 확인해 주세요.");
  if(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND user_id=? AND member_id=? FOR UPDATE",String.class,id,target,member).isEmpty())throw ServiceValues.error(HttpStatus.CONFLICT,"모임 참여 상태가 바뀌었어요.");
  ObjectNode before=(ObjectNode)accounts.document(user,true),after=(ObjectNode)accounts.document(target,true);var event=((ObjectNode)SharedGroupService.event(before,(String)locked.get("event_id"))).deepCopy();
  String oldId=event.path("id").asText(),newId=ServiceValues.id();event.put("id",newId);event.remove(List.of("sharing","readOnly","sourceEventId"));event.set("spendingMember",mapper.valueToTree(Map.of("userId",target,"memberId",member)));((ArrayNode)after.path("events")).add(event);
  var kept=mapper.createArrayNode();for(var e:before.path("events"))if(!oldId.equals(e.path("id").asText()))kept.add(e);before.set("events",kept);
  accounts.write(user,before);accounts.write(target,after);
  jdbc.update("DELETE FROM shared_group_member WHERE group_id=? AND user_id=?",id,target);
  jdbc.update("UPDATE group_disconnect_request SET status='cancelled',resolved_by=?,resolved_at=? WHERE group_id=? AND user_id=? AND status='pending'",user,ServiceValues.now(),id,target);
  jdbc.update("INSERT INTO shared_group_member(group_id,user_id,member_id,joined_at) VALUES (?,?,?,?)",id,user,locked.get("owner_member_id"),ServiceValues.now());
  jdbc.update("UPDATE shared_group SET owner_user_id=?,event_id=?,owner_member_id=? WHERE id=?",target,newId,member,id);
  // Preserve the amounts and participant IDs. Only the source account and event address change.
  jdbc.update("DELETE FROM settlement_reminder WHERE group_id=? OR (owner_user_id=? AND event_id=?)",id,user,oldId);
  jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE group_id=? AND status='pending'",ServiceValues.now(),id);
  jdbc.update("DELETE FROM group_join_link_slot WHERE group_id=?",id);jdbc.update("DELETE FROM group_join_link WHERE group_id=?",id);
  jdbc.update("UPDATE account_notification SET event_id=? WHERE user_id=? AND event_id=?",newId,target,"shared:"+id);
  jdbc.update("UPDATE account_notification SET event_id=? WHERE user_id=? AND event_id=?","shared:"+id,user,oldId);
  notifications.ownerTransferred(id,target,event);
 }
}
