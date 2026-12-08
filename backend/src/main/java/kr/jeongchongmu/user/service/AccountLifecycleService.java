package kr.jeongchongmu.user.service;

import java.util.*;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.group.service.GroupMembershipService;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.user.dto.AccountDeletionRequest;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Transfers and archives ledgers in the same transaction as account deletion. */
@Service
public class AccountLifecycleService {
 static final String POLICY_VERSION="designated-successor-v1";
 private final AccountDataRepository accounts;private final JdbcTemplate jdbc;
 private final ServiceAccess access;
 private final GroupMembershipService groups;
 private final ObjectMapper mapper;
 public AccountLifecycleService(JdbcTemplate jdbc,ServiceAccess access,GroupMembershipService groups,ObjectMapper mapper,AccountDataRepository accounts){
  this.accounts=accounts;this.jdbc=jdbc;this.access=access;this.groups=groups;this.mapper=mapper;
 }
 @Transactional(readOnly=true)
 public Map<String,Object> preview(String user){
  var result=new LinkedHashMap<String,Object>();
  var data=accounts.document(user);
  var owned=new ArrayList<Map<String,Object>>();
  int transferCount=0;
  for(var group:jdbc.queryForList("SELECT id,event_id FROM shared_group WHERE owner_user_id=? ORDER BY id",user)){
   String id=(String)group.get("id");
   var candidates=groups.successors(user,id);
   if(!candidates.isEmpty())transferCount++;
   owned.add(Map.of("id",id,"eventId",group.get("event_id"),"name",SharedGroupService.event(data,(String)group.get("event_id")).path("name").asText("모임"),"members",candidates.size(),"successors",candidates));
  }
  result.put("request",jdbc.queryForList("SELECT id,status,requested_at,completed_at,result_message FROM account_deletion_request WHERE user_id=?",user));
  result.put("ownedGroups",owned);
  result.put("archiveCount",Math.max(0,data.path("events").size()-transferCount));
  result.put("joinedGroups",jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE user_id=?",Integer.class,user));
  result.put("policyReady",true);result.put("policyVersion",POLICY_VERSION);
  result.put("deletes",List.of("이메일·비밀번호·모든 로그인 세션 및 푸시 기기 토큰","성명·생년월일·성별","개인 가계부의 수입·지출·메모","개인 친구 목록·문의 및 첨부 이미지·개인 알림·설정"));
  result.put("preserves",List.of("다른 가입 멤버가 있는 모임은 직접 지정한 새 총무에게 즉시 인계하고 알려요.","인계할 가입 멤버가 없는 모임·여행은 자동 종료하고 별도 보관해요. 이미 정산완료인 기록은 완료 상태를 유지해요.","미완료 정산은 ‘총무 탈퇴로 종료’로 보관하며, 지출·분담·입금 상태와 참여자 ID는 유지해요. 미정산 금액은 소멸하지 않아요.","신고와 운영 감사 기록은 남으며, 탈퇴한 계정의 식별 ID는 공동 기록의 참조를 위해 유지해요."));
  result.put("notice","모임별 새 총무를 선택하고 현재 비밀번호를 확인하면 인계·기록 보관·계정 삭제를 함께 처리해요. 처리 중 오류가 생기면 탈퇴와 인계를 모두 취소해요. 탈퇴 후에는 로그인하거나 개인 기록을 복구할 수 없어요.");
  return result;
 }

 @Transactional public Map<String,Object> request(String authorization,AccountDeletionRequest r){
  if(r==null||!r.confirmed())throw ServiceValues.error(HttpStatus.BAD_REQUEST,"삭제 안내를 확인하고 최종 동의해 주세요.");
  String user=access.reauthenticate(authorization,r.password());
  // Match the ordered account locks used by normal transfers; validate before any mutation.
  var lockAccounts=new TreeSet<String>();lockAccounts.add(user);
  lockAccounts.addAll(jdbc.queryForList("SELECT m.user_id FROM shared_group_member m JOIN shared_group g ON g.id=m.group_id WHERE g.owner_user_id=?",String.class,user));
  for(String account:lockAccounts)accounts.lock(account);
  UserRepository.requireActive(jdbc,user);
  var owned=jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=? ORDER BY id FOR UPDATE",user);
  var selections=r.successors()==null?Map.<String,String>of():r.successors();
  var transfers=new LinkedHashMap<String,String>();
  var ownedIds=new HashSet<String>();
  for(var group:owned){
   String groupId=(String)group.get("id");ownedIds.add(groupId);
   var candidates=jdbc.queryForList("SELECT m.member_id FROM shared_group_member m JOIN `user` u ON u.id=m.user_id WHERE m.group_id=? AND u.deleted_at IS NULL FOR UPDATE",String.class,groupId);
   if(candidates.isEmpty())continue;
   String selected=selections.get(groupId);
   if(selected==null||!candidates.contains(selected))throw ServiceValues.error(HttpStatus.CONFLICT,"모임별로 현재 참여 중인 회원을 새 총무로 선택해 주세요. 멤버가 바뀌었다면 안내를 다시 불러와 주세요.");
   String target=jdbc.queryForObject("SELECT user_id FROM shared_group_member WHERE group_id=? AND member_id=?",String.class,groupId,selected);
   if(!lockAccounts.contains(target))throw ServiceValues.error(HttpStatus.CONFLICT,"모임 멤버가 바뀌었어요. 탈퇴 안내를 다시 불러와 주세요.");
   transfers.put(groupId,selected);
  }
  if(!ownedIds.containsAll(selections.keySet()))throw ServiceValues.error(HttpStatus.CONFLICT,"총무인 모임이 바뀌었어요. 탈퇴 안내를 다시 불러와 주세요.");
  var old=jdbc.queryForList("SELECT id FROM account_deletion_request WHERE user_id=? FOR UPDATE",String.class,user);
  String id=old.isEmpty()?ServiceValues.id():old.getFirst();
  if(old.isEmpty())jdbc.update("INSERT INTO account_deletion_request(id,user_id,status,policy_version,requested_at) VALUES (?,?,'processing',?,?)",id,user,POLICY_VERSION,ServiceValues.now());
  for(var transfer:transfers.entrySet())groups.transfer(user,transfer.getKey(),transfer.getValue());
  int archived=0;
  for(var value:accounts.document(user,true).path("events")){
   ObjectNode snapshot=((ObjectNode)value).deepCopy();
   String reason=snapshot.path("settlementFinalized").asBoolean()?"settlement_finalized":"owner_deleted";
   snapshot.put("closed",true);snapshot.put("archiveReason",reason);snapshot.put("archivedAt",ServiceValues.now().toString()+"Z");
   // Never synthesize payments or settlementFinalized while archiving.
   jdbc.update("INSERT INTO account_settlement_archive(id,deletion_request_id,event_id,archive_reason,payload,archived_at) VALUES (?,?,?,?,?,?)",ServiceValues.id(),id,snapshot.path("id").asText(),reason,mapper.writeValueAsString(snapshot),ServiceValues.now());
   archived++;
  }
  for(String group:jdbc.queryForList("SELECT id FROM shared_group WHERE owner_user_id=? FOR UPDATE",String.class,user)){
   jdbc.update("DELETE FROM settlement_reminder WHERE group_id=?",group);
   jdbc.update("DELETE FROM group_join_link_slot WHERE group_id=?",group);
   jdbc.update("DELETE FROM group_join_link WHERE group_id=?",group);
   jdbc.update("DELETE FROM group_invitation WHERE group_id=?",group);
   jdbc.update("DELETE FROM shared_group_member WHERE group_id=?",group);
   jdbc.update("DELETE FROM shared_group WHERE id=?",group);
  }
  jdbc.update("DELETE FROM shared_group_member WHERE user_id=?",user);
  jdbc.update("DELETE FROM group_invitation WHERE target_user_id=?",user);
  jdbc.update("DELETE FROM settlement_reminder WHERE user_id=? OR owner_user_id=?",user,user);
  jdbc.update("DELETE FROM notification_device WHERE session_hash IN (SELECT token_hash FROM auth_session WHERE user_id=?)",user);
  jdbc.update("DELETE FROM auth_session WHERE user_id=?",user);
  jdbc.update("DELETE FROM local_account WHERE user_id=?",user);
  jdbc.update("DELETE FROM support_attachment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE user_id=?)",user);
  jdbc.update("DELETE FROM support_reply WHERE ticket_id IN (SELECT id FROM support_ticket WHERE user_id=?)",user);
  jdbc.update("DELETE FROM support_ticket WHERE user_id=?",user);
  jdbc.update("DELETE FROM member_friendship WHERE user_low=? OR user_high=?",user,user);
  jdbc.update("DELETE FROM user_block WHERE user_id=? OR target_user_id=?",user,user);
  for(String table:List.of("ledger_goal_notice","ledger_month_goal","ledger_goal_setting","personal_ledger_entry","expense_category","user_notification_setting","account_notification","user_group_archive","account_data","user_consent","user_consent_event","registration_age_confirmation","admin_user"))jdbc.update("DELETE FROM "+table+" WHERE user_id=?",user);
  // Non-login tombstone preserves existing shared participant, report and audit references.
  jdbc.update("UPDATE `user` SET full_name=NULL,nickname='탈퇴한 회원',birth_date=NULL,birth_year=NULL,gender=NULL,deleted_at=?,updated_at=? WHERE id=?",ServiceValues.now(),ServiceValues.now(),user);
  String message="회원 탈퇴가 완료됐어요. 모임 "+transfers.size()+"개를 인계하고 "+archived+"개 기록을 보관했어요.";
  jdbc.update("UPDATE account_deletion_request SET status='completed',policy_version=?,completed_at=?,result_message=? WHERE id=?",POLICY_VERSION,ServiceValues.now(),message,id);
  return Map.of("id",id,"status","completed","message",message);
 }
 @Transactional public void progress(String admin,String id,String message){if(jdbc.update("UPDATE account_deletion_request SET status='processing',result_message=? WHERE id=? AND status<>'completed'",ServiceValues.text(message,2000,"처리 안내"),id)==0)throw ServiceValues.error(HttpStatus.CONFLICT,"요청이 없거나 이미 처리됐어요.");access.audit(admin,"deletion.progress",id);}
}
