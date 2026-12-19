package kr.jeongchongmu.user.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.auth.repository.AuthRepository;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.group.service.GroupMembershipService;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.group.repository.SharedGroupReadRepository;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.notification.service.NotificationSettings;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import kr.jeongchongmu.support.service.SupportService;
import kr.jeongchongmu.user.controller.AccountDataController;
import kr.jeongchongmu.user.dto.AccountDataSaveRequest;
import kr.jeongchongmu.user.dto.AccountDeletionRequest;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.junit.jupiter.api.*;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import tools.jackson.databind.*;
import tools.jackson.databind.node.*;

/** Real authentication, ledger SQL, foreign keys and rollback; no personal or production DB is used. */
public class AccountLifecycleServiceTest {
 JdbcTemplate jdbc;
 DataSourceTransactionManager transactions;
 final ObjectMapper mapper=new ObjectMapper();
 AuthService auth;
 SharedGroupService sharing;
 GroupMembershipService groups;
 AccountDataRepository accounts;
 AccountLifecycleService lifecycle;
 record Account(String id,String token,String email){String header(){return "Bearer "+token;}}
 public static String dateFormat(java.sql.Date date,String format){return date==null?null:date.toLocalDate().toString();}

 @BeforeEach void setup()throws Exception{
  var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  jdbc=new JdbcTemplate(ds);transactions=new DataSourceTransactionManager(ds);
  jdbc.execute("CREATE ALIAS DATE_FORMAT FOR 'kr.jeongchongmu.user.service.AccountLifecycleServiceTest.dateFormat'");
  jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,full_name VARCHAR(50),nickname VARCHAR(50),birth_date DATE,birth_year INT,gender VARCHAR(20),created_at DATETIME(6),updated_at DATETIME(6),deleted_at DATETIME(6))");
  jdbc.execute("CREATE TABLE local_account(user_id CHAR(36) PRIMARY KEY,email VARCHAR(254) UNIQUE,password_hash VARCHAR(100),email_verified_at DATETIME(6),created_at DATETIME(6),FOREIGN KEY(user_id) REFERENCES `user`(id))");
  jdbc.execute("CREATE TABLE auth_session(token_hash CHAR(64) PRIMARY KEY,user_id CHAR(36),created_at DATETIME(6),expires_at DATETIME(6),FOREIGN KEY(user_id) REFERENCES `user`(id))");
  jdbc.execute("CREATE TABLE account_data_head(user_id CHAR(36) PRIMARY KEY,revision BIGINT,FOREIGN KEY(user_id) REFERENCES `user`(id))");
  jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),revision BIGINT,payload LONGTEXT,created_at DATETIME(6),PRIMARY KEY(user_id,revision),FOREIGN KEY(user_id) REFERENCES `user`(id))");
  for(String file:List.of("V9__shared_group.sql","V11__member_friendship.sql","V12__closed_group_join_links.sql","V13__group_notifications.sql","V16__account_support_and_release.sql","V17__group_leave_history.sql","V19__consent_change_history.sql","V24__account_settlement_archive.sql","V26__group_disconnect_requests.sql","V30__remove_profile_images.sql","V31__remove_retired_account_backups.sql","V32__personal_ledger.sql","V33__user_expense_categories.sql","V35__monthly_consumption_goals.sql","V37__retention_and_access_logs.sql")){
   String sql=Files.readString(Path.of("src/main/resources/db/migration/mysql",file)).replaceAll("(?m)--.*$","").replace(" CHARACTER SET ascii COLLATE ascii_bin","").replace("UTC_TIMESTAMP(6)","CURRENT_TIMESTAMP");
   for(String statement:sql.split(";"))if(!statement.isBlank())jdbc.execute(statement);
  }
  accounts=new AccountDataRepository(jdbc,mapper,event -> {});
  auth=tx(new AuthService(new AuthRepository(jdbc)));
  var notifications=tx(new GroupNotifications(jdbc,mapper,new NotificationPush(jdbc,mapper,false,"")));
  sharing=tx(new SharedGroupService(jdbc,mapper,notifications,new SharedGroupReadRepository(jdbc,mapper)));
  groups=tx(new GroupMembershipService(jdbc,mapper,sharing,notifications,accounts));
  lifecycle=tx(new AccountLifecycleService(jdbc,new ServiceAccess(jdbc,auth,""),groups,mapper,accounts));
 }
 @SuppressWarnings("unchecked") <T>T tx(T value){var p=new ProxyFactory(value);p.setProxyTargetClass(true);p.addAdvice(new TransactionInterceptor(transactions,new AnnotationTransactionAttributeSource()));return (T)p.getProxy();}
 Account account(){String email=UUID.randomUUID()+"@example.test";var r=auth.register(email,"password1234","비공개 이름","회원",null,null);return new Account((String)((Map<?,?>)r.get("user")).get("id"),(String)r.get("accessToken"),email);}
 ObjectNode event(String id){return (ObjectNode)mapper.valueToTree(Map.of("id",id,"name",id,"type","trip","people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","멤버"),Map.of("id","c","name","이름 멤버")),"expenses",List.of(Map.of("id","expense","name","식사","date","2026-12-01","payer","a","amount",90000,"items",List.of(Map.of("mode","equal","amount",90000,"people",List.of("a","b"))))),"payments",List.of()));}
 void save(Account a,JsonNode...events){accounts.lock(a.id());accounts.write(a.id(),mapper.valueToTree(Map.of("friends",List.of(Map.of("id","private","name","개인 친구")),"groups",List.of(),"events",List.of(events))));}
 String shared(Account owner,Account member,String event){var invite=sharing.invite(owner.id(),event,"a","b",member.id());sharing.respond(member.id(),(String)invite.get("id"),true);return (String)invite.get("groupId");}
 Map<String,Object> remove(Account a,Map<String,String> successors){return lifecycle.request(a.header(),new AccountDeletionRequest("password1234",true,successors));}
 int count(String table,String user){return jdbc.queryForObject("SELECT COUNT(*) FROM "+table+" WHERE user_id=?",Integer.class,user);}
 void rejected(HttpStatus status,Runnable action){assertEquals(status,assertThrows(ResponseStatusException.class,action::run).getStatusCode());}

 @Test void noAcceptedMembersArchivesActiveUnpaidAndFinalizedLedgersAndDeletesPersonalData(){
  var owner=account();var pending=account();
  var active=event("active");var unpaid=event("unpaid").put("closed",true);var complete=event("complete").put("closed",true).put("settlementFinalized",true);
  complete.set("payments",mapper.valueToTree(List.of(Map.of("id","paid","from","b","to","a","amount",45000))));
  save(owner,active,unpaid,complete);sharing.invite(owner.id(),"unpaid","a","b",pending.id());
  jdbc.update("INSERT INTO personal_ledger_entry(user_id,id,revision,kind,amount,category,entry_date,title,memo,created_at,updated_at) VALUES (?,'private',1,'expense',1000,'meal','2026-01-01','개인 지출','비공개 메모',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",owner.id());
  jdbc.update("INSERT INTO ledger_goal_setting VALUES (?,TRUE,TRUE,1)",owner.id());
  jdbc.update("INSERT INTO ledger_month_goal VALUES (?,'2026-12',1000000,1,80)",owner.id());
  jdbc.update("INSERT INTO ledger_goal_notice VALUES (?,'2026-12','threshold_80')",owner.id());
  var other=auth.login(owner.email(),"password1234");
  jdbc.update("INSERT INTO support_ticket(id,user_id,ticket_type,title,body,status,idempotency_key,created_at,updated_at) VALUES (?,?,'service','문의','개인 문의','received','once',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)","ticket",owner.id());
  jdbc.update("INSERT INTO support_attachment VALUES ('attachment','ticket',X'0102')");
  jdbc.update("INSERT INTO support_reply VALUES ('reply','ticket',?,'답변',CURRENT_TIMESTAMP)",pending.id());
  jdbc.update("INSERT INTO notification_device SELECT 'ExponentPushToken[fixture]',token_hash FROM auth_session WHERE user_id=? LIMIT 1",owner.id());
  var preview=lifecycle.preview(owner.id());assertEquals(true,preview.get("policyReady"));assertEquals(3,preview.get("archiveCount"));
  assertEquals("completed",remove(owner,Map.of()).get("status"));
  for(var original:List.of(active,unpaid,complete)){
   var archived=mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_settlement_archive WHERE event_id=?",String.class,original.path("id").asText()));
   assertTrue(archived.path("closed").asBoolean());assertEquals(original.path("people"),archived.path("people"));
   assertEquals(original.path("expenses"),archived.path("expenses"));assertEquals(original.path("payments"),archived.path("payments"));
   assertEquals(original.path("settlementFinalized"),archived.path("settlementFinalized"));
   assertEquals(SettlementCalculation.transfers(original),SettlementCalculation.transfers(archived));
   assertEquals(original==complete?"settlement_finalized":"owner_deleted",archived.path("archiveReason").asText());
  }
  for(String table:List.of("ledger_goal_setting","ledger_month_goal","ledger_goal_notice","personal_ledger_entry","local_account","auth_session","account_data","support_ticket"))assertEquals(0,count(table,owner.id()),table);
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM notification_device",Integer.class));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM support_attachment",Integer.class));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM group_invitation",Integer.class));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group",Integer.class));
  assertNull(jdbc.queryForObject("SELECT full_name FROM `user` WHERE id=?",String.class,owner.id()));
  rejected(HttpStatus.UNAUTHORIZED,()->auth.me(owner.header()));rejected(HttpStatus.UNAUTHORIZED,()->auth.me("Bearer "+other.get("accessToken")));
  rejected(HttpStatus.UNAUTHORIZED,()->auth.login(owner.email(),"password1234"));rejected(HttpStatus.UNAUTHORIZED,()->remove(owner,Map.of()));
 }

 @Test void accountDeletionUsesOnlyCurrentLedgerTables(){
  var owner=account();var other=account();save(owner,event("private"));save(other,event("other"));
  assertEquals("completed",remove(owner,Map.of()).get("status"));
  assertEquals(0,count("account_data",owner.id()));assertEquals(1,count("account_data",other.id()));
  assertNotNull(auth.me(other.header()));
 }

 @Test void designatedMemberImmediatelyOwnsExactLedgerAndGetsNotification(){
  var owner=account();var member=account();save(owner,event("shared"));save(member,event("private"));String id=shared(owner,member,"shared");
  var before=sharing.detail(owner.id(),id).deepCopy();
  assertEquals("completed",remove(owner,Map.of(id,"b")).get("status"));
  assertEquals(member.id(),jdbc.queryForObject("SELECT owner_user_id FROM shared_group WHERE id=?",String.class,id));
  var after=sharing.detail(member.id(),id);
  for(String field:List.of("people","expenses","payments","closed","settlementFinalized"))assertEquals(before.path(field),after.path(field),field);
  assertEquals(SettlementCalculation.transfers(before),SettlementCalculation.transfers(after));
  assertEquals(2,accounts.document(member.id()).path("events").size());assertEquals("private",accounts.document(member.id()).path("events").get(0).path("id").asText());
  assertEquals(0,count("shared_group_member",owner.id()));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND kind='owner_transferred' AND event_id=?",Integer.class,member.id(),after.path("id").asText()));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_settlement_archive",Integer.class));
  assertEquals("b",after.path("spendingMember").path("memberId").asText());
  assertNotNull(auth.me(member.header()));
 }

 @Test void allGroupsRequireValidCurrentSuccessorsBeforeAnyTransfer(){
  var owner=account();var member=account();var outsider=account();save(owner,event("one"),event("two"));String one=shared(owner,member,"one"),two=shared(owner,member,"two");
  var before=accounts.document(owner.id()).deepCopy();
  rejected(HttpStatus.BAD_REQUEST,()->lifecycle.request(owner.header(),new AccountDeletionRequest("wrong",true,Map.of(one,"b",two,"b"))));
  rejected(HttpStatus.BAD_REQUEST,()->lifecycle.request(owner.header(),new AccountDeletionRequest("password1234",false,Map.of(one,"b",two,"b"))));
  for(var selections:List.of(Map.<String,String>of(),Map.of(one,"b"),Map.of(one,"b",two,"c"),Map.of(one,"b",two,outsider.id()),Map.of(one,"b",two,"b","foreign-group","b")))rejected(HttpStatus.CONFLICT,()->remove(owner,selections));
  assertEquals(before,accounts.document(owner.id()));assertEquals(0,count("account_deletion_request",owner.id()));assertNotNull(auth.me(owner.header()));
  jdbc.update("UPDATE `user` SET deleted_at=CURRENT_TIMESTAMP WHERE id=?",member.id());
  assertTrue(groups.successors(owner.id(),one).isEmpty());rejected(HttpStatus.UNAUTHORIZED,()->groups.transfer(owner.id(),one,"b"));
 }

 @Test void failureAfterTransferRollsBackOwnershipNotificationsArchiveAndAccountDeletion(){
  var owner=account();var member=account();save(owner,event("shared"),event("archive-failure"));String id=shared(owner,member,"shared");
  var before=accounts.document(owner.id()).deepCopy();long revision=jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Long.class,owner.id());
  jdbc.execute("ALTER TABLE account_settlement_archive ADD CONSTRAINT fail_fixture CHECK(event_id<>'archive-failure')");
  assertThrows(org.springframework.dao.DataIntegrityViolationException.class,()->remove(owner,Map.of(id,"b")));
  assertEquals(owner.id(),jdbc.queryForObject("SELECT owner_user_id FROM shared_group WHERE id=?",String.class,id));assertEquals(before,accounts.document(owner.id()));
  assertEquals(revision,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Long.class,owner.id()));
  assertEquals(0,accounts.document(member.id()).path("events").size());assertEquals(0,count("account_deletion_request",owner.id()));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE kind='owner_transferred'",Integer.class));assertNotNull(auth.me(owner.header()));
 }

 @Test void ordinaryMemberDeletionDetachesAccountWithoutChangingTheOtherOwnersLedger(){
  var owner=account();var member=account();save(owner,event("shared"));String id=shared(owner,member,"shared");var before=accounts.document(owner.id()).deepCopy();
  remove(member,Map.of());assertEquals(before,accounts.document(owner.id()));assertEquals(owner.id(),jdbc.queryForObject("SELECT owner_user_id FROM shared_group WHERE id=?",String.class,id));assertEquals(0,count("shared_group_member",member.id()));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_settlement_archive",Integer.class));assertNotNull(auth.me(owner.header()));
 }

 @Test void staleAuthenticatedWritesAndInvitationsCannotResurrectDeletedAccount(){
  var owner=account();var member=account();save(owner,event("shared"));var invitation=sharing.invite(owner.id(),"shared","a","b",member.id());remove(member,Map.of());
  rejected(HttpStatus.BAD_REQUEST,()->sharing.invite(owner.id(),"shared","a","b",member.id()));
  rejected(HttpStatus.NOT_FOUND,()->sharing.respond(member.id(),(String)invitation.get("id"),true));
  var staleAuth=org.mockito.Mockito.mock(AuthService.class);org.mockito.Mockito.when(staleAuth.me(member.header())).thenReturn(Map.of("id",member.id()));
  var controller=tx(new AccountDataController(tx(new AccountDataService(jdbc,mapper,staleAuth,sharing,new AccountDataRepository(jdbc,mapper,event -> {})))));
  rejected(HttpStatus.UNAUTHORIZED,()->controller.save(member.header(),new AccountDataSaveRequest(0L,mapper.valueToTree(Map.of("friends",List.of(),"groups",List.of(),"events",List.of())))));
  assertEquals(0,count("account_data",member.id()));
  rejected(HttpStatus.UNAUTHORIZED,()->tx(new SupportService(jdbc,new ServiceAccess(jdbc,auth,""))).createTicket(member.id(),null));
  rejected(HttpStatus.UNAUTHORIZED,()->tx(new NotificationSettings(jdbc)).save(member.id(),Map.of()));
  rejected(HttpStatus.UNAUTHORIZED,()->tx(new LegalService(jdbc,mapper)).accept(member.id(),List.of()));
  assertEquals(0,count("support_ticket",member.id()));assertEquals(0,count("user_notification_setting",member.id()));
 }
}
