package kr.jeongchongmu.integration;

import java.net.URI;
import java.net.http.*;
import java.util.*;
import java.util.concurrent.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.notification.service.NotificationSettings;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import tools.jackson.databind.*;

/** Dedicated disposable MySQL and Redis only. Verifies HTTP results against actual committed rows. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
 "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}","spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}","spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}",
 "spring.data.redis.host=${JEONGCHONGMU_TEST_REDIS_HOST:127.0.0.1}","spring.data.redis.port=${JEONGCHONGMU_TEST_REDIS_PORT}","spring.data.redis.password=","spring.data.redis.database=${JEONGCHONGMU_TEST_REDIS_DATABASE:0}"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL",matches="jdbc:mysql:.*")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class LaunchReadinessMySqlTest {
 @LocalServerPort int port;@Autowired JdbcTemplate jdbc;@Autowired AuthService auth;
 final ObjectMapper mapper=new ObjectMapper();final HttpClient client=HttpClient.newHttpClient();
 String terms=UUID.randomUUID().toString(),privacy=UUID.randomUUID().toString(),optional=UUID.randomUUID().toString();
 String previousOperator;
 record Account(String id,String token,String email){}
 Account account(){String email=UUID.randomUUID()+"@example.test";var s=auth.register(email,"password1234","테스트 성명","테스트 회원",null,null);return new Account((String)((Map<?,?>)s.get("user")).get("id"),(String)s.get("accessToken"),email);}
 HttpResponse<String> call(String path,Object body,String token)throws Exception{var b=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path)).timeout(java.time.Duration.ofSeconds(20));if(token!=null)b.header("Authorization","Bearer "+token);if(body!=null)b.header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));return client.send(b.build(),HttpResponse.BodyHandlers.ofString());}
 JsonNode json(HttpResponse<String> r){return mapper.readTree(r.body());}
 void status(int expected,HttpResponse<String> r){assertEquals(expected,r.statusCode(),r.body());}
 @BeforeAll void prepare(){assertEquals(39,jdbc.queryForObject("SELECT MAX(CAST(version AS UNSIGNED)) FROM flyway_schema_history WHERE success=TRUE",Integer.class));assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE published=TRUE AND version='2026-12-08.1' AND document_type IN ('terms','privacy')",Integer.class));
  var operator=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class);previousOperator=operator.isEmpty()?null:operator.getFirst();
  // The release now contains real published policies. Explicit test fixtures must be newer.
  for(var pair:List.of(List.of(terms,"terms"),List.of(privacy,"privacy"),List.of(optional,"optional_profile")))jdbc.update("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,'테스트 전용 문서','법적 효력 없는 테스트 fixture',UTC_TIMESTAMP(6),TRUE,?,FALSE,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))",pair.get(0),pair.get(1),"test-only-"+terms.substring(0,8),!pair.get(1).equals("optional_profile"));
  jdbc.update("INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('operator',?,UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE payload=VALUES(payload)","{\"minimumAge\":14}");
 }
 @AfterAll void restorePolicyConfiguration(){
  jdbc.update("UPDATE legal_document SET published=FALSE WHERE id IN (?,?,?)",terms,privacy,optional);
  if(previousOperator!=null)jdbc.update("UPDATE service_configuration SET payload=? WHERE config_key='operator'",previousOperator);
 }
 List<Map<String,Object>> required(){return List.of(Map.of("documentId",terms,"accepted",true),Map.of("documentId",privacy,"accepted",true));}
 Map<String,Object> registration(){var r=new LinkedHashMap<String,Object>();r.put("email",UUID.randomUUID()+"@example.test");r.put("password","password1234");r.put("fullName","홍길동");r.put("consents",required());r.put("ageConfirmed",true);return r;}
 @Test @Order(1) void publicDocumentsAndExternalDeletionAreAccessibleWithoutSession()throws Exception{
  var r=call("/public/privacy",null,null);status(200,r);assertTrue(r.body().contains("얼마 나옴"));assertTrue(r.body().contains("test-only"));
  r=call("/public/delete-account",null,null);status(200,r);assertTrue(r.body().contains("가입 이메일"));assertTrue(r.headers().firstValue("Content-Security-Policy").orElse("").contains("frame-ancestors 'none'"));assertFalse(r.body().contains("localStorage"));
  status(401,call("/api/service/profile",null,null));status(401,call("/api/service/deletion",Map.of("confirmed",true,"password","password1234"),null));
 }
 @Test @Order(2) void registrationEnforcesVersionedConsentAndAgeAndLeavesOptionalFree()throws Exception{
  var r=registration();r.put("consents",List.of());status(400,call("/api/auth/register",r,null));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM local_account WHERE email=?",Integer.class,r.get("email")));
  r.put("consents",required());r.put("ageConfirmed",false);status(400,call("/api/auth/register",r,null));r.put("ageConfirmed",true);
  var response=call("/api/auth/register",r,null);status(200,response);String user=json(response).path("user").path("id").asText();assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=?",Integer.class,user));assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent_event WHERE user_id=?",Integer.class,user));assertEquals(14,jdbc.queryForObject("SELECT minimum_age FROM registration_age_confirmation WHERE user_id=?",Integer.class,user));assertNull(jdbc.queryForObject("SELECT birth_date FROM `user` WHERE id=?",Object.class,user));
  var old=account();assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=?",Integer.class,old.id()));
 }
 @Test @Order(3) void absentPoliciesDoNotFabricateConsentOrFinishRegistration()throws Exception{
  var previouslyPublished=jdbc.queryForList("SELECT id FROM legal_document WHERE published=TRUE AND document_type IN ('terms','privacy')",String.class);
  jdbc.update("UPDATE legal_document SET published=FALSE WHERE document_type IN (?,?)","terms","privacy");
  try{status(503,call("/api/auth/register",registration(),null));assertFalse(json(call("/api/service/legal",null,null)).path("registrationReady").asBoolean());var draft=call("/public/terms",null,null);status(200,draft);assertTrue(draft.body().contains("미시행"));}finally{for(String id:previouslyPublished)jdbc.update("UPDATE legal_document SET published=TRUE WHERE id=?",id);}
 }
 @Test @Order(4) void profileBelongsToSessionAndPhotoUploadsAreRetired()throws Exception{
  var a=account();var b=account();var r=new HashMap<String,Object>();r.put("nickname","무시할 별명");r.put("userId",b.id());r.put("fullName","내 이름");status(200,call("/api/auth/me",r,a.token()));assertEquals("내 이름",jdbc.queryForObject("SELECT nickname FROM `user` WHERE id=?",String.class,a.id()));assertEquals("테스트 성명",jdbc.queryForObject("SELECT nickname FROM `user` WHERE id=?",String.class,b.id()));
  status(404,call("/api/service/profile/image",Map.of("image","retired upload"),a.token()));assertFalse(json(call("/api/service/profile",null,a.token())).has("image"));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='user_profile_image'",Integer.class));
 }
 @Test @Order(5) void optionalConsentWithdrawalDeletesProfileFieldsAndRetainsRealHistory()throws Exception{
  var a=account();var profile=Map.of("nickname","선택 회원","birthDate","2000-01-01","gender","female");status(400,call("/api/auth/me",profile,a.token()));
  status(200,call("/api/service/consents",Map.of("consents",List.of(Map.of("documentId",optional,"accepted",true))),a.token()));status(200,call("/api/auth/me",profile,a.token()));assertEquals("female",jdbc.queryForObject("SELECT gender FROM `user` WHERE id=?",String.class,a.id()));
  status(200,call("/api/service/consents",Map.of("consents",List.of(Map.of("documentId",optional,"accepted",false))),a.token()));assertNull(jdbc.queryForObject("SELECT gender FROM `user` WHERE id=?",String.class,a.id()));assertNull(jdbc.queryForObject("SELECT birth_date FROM `user` WHERE id=?",Object.class,a.id()));assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent_event WHERE user_id=?",Integer.class,a.id()));
 }
 @Test @Order(6) void notificationsPersistAcrossFreshSessionAndDisableActualDeliveryCategory()throws Exception{
  var a=account();var values=new LinkedHashMap<String,Boolean>();for(String key:NotificationSettings.FIELDS)values.put(key,false);status(200,call("/api/service/notification-settings",values,a.token()));var second=auth.login(a.email(),"password1234");String token=(String)second.get("accessToken");assertFalse(json(call("/api/service/notification-settings",null,token)).path("invitation").asBoolean());assertFalse(NotificationSettings.allowed(jdbc,a.id(),"final_requested"));assertFalse(NotificationSettings.allowed(jdbc,a.id(),"settlement_finalized"));assertEquals(0,jdbc.queryForObject("SELECT invitation+settlement_request+reminder FROM user_notification_setting WHERE user_id=?",Integer.class,a.id()));
 }
 @Test @Order(7) void inquiryIsIdempotentPrivateAndAdminReplyIsCommitted()throws Exception{
  var a=account();var b=account();var operator=account();jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",operator.id());
  var body=Map.of("type","bug","title","테스트 문의","body","상세 내용","requestId",UUID.randomUUID().toString(),"appVersion","1.0.0","osName","android");var r=call("/api/service/tickets",body,a.token());status(200,r);String id=json(r).path("id").asText();assertEquals(id,json(call("/api/service/tickets",body,a.token())).path("id").asText());assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM support_ticket WHERE id=?",Integer.class,id));status(404,call("/api/service/tickets/"+id,null,b.token()));status(403,call("/api/service/admin",null,a.token()));
  status(200,call("/api/service/admin/tickets/"+id,Map.of("body","문제를 확인했어요.","status","answered"),operator.token()));assertEquals("answered",jdbc.queryForObject("SELECT status FROM support_ticket WHERE id=?",String.class,id));assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM support_reply WHERE ticket_id=?",Integer.class,id));assertEquals("문제를 확인했어요.",json(call("/api/service/tickets/"+id,null,a.token())).path("replies").get(0).path("body").asText());assertTrue(jdbc.queryForObject("SELECT COUNT(*) FROM admin_audit WHERE admin_id=?",Integer.class,operator.id())>0);
 }
 @Test @Order(8) void administratorControlsPublishedArticlesAndVersionUrls()throws Exception{
  var a=account();jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",a.id());var article=Map.of("type","notice","title","새 공지","body","공지 본문","category","서비스","order",0,"pinned",true,"published",false);
  String id=json(call("/api/service/admin/articles",article,a.token())).path("id").asText();status(404,call("/api/service/articles/"+id,null,null));var published=new HashMap<String,Object>(article);published.put("published",true);status(200,call("/api/service/admin/articles/"+id,published,a.token()));status(200,call("/api/service/articles/"+id,null,null));assertTrue(json(call("/api/service/articles?type=faq&search=이메일",null,null)).size()>0);
  status(400,call("/api/service/admin/version/android",Map.of("latest","2.0.0","minimum","1.5.0","storeUrl","https://example.test/fake","message",""),a.token()));status(200,call("/api/service/admin/version/android",Map.of("latest","2.0.0","minimum","0.0.0","message","새 버전 준비"),a.token()));var v=json(call("/api/service/version?platform=android&current=1.0.0",null,null));assertTrue(v.path("available").asBoolean());assertFalse(v.path("required").asBoolean());assertTrue(v.path("storeUrl").isNull());
  status(409,call("/api/service/admin/legal",Map.of("type","terms","version",UUID.randomUUID().toString(),"title","운영 검토 전","body","미확정","effectiveAt","2026-01-01T00:00:00Z","required",true,"reconfirm",false,"published",true),a.token()));
  status(200,call("/api/service/admin/articles/"+id,published,a.token()));assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND event_id=?",Integer.class,a.id(),"notice:"+id));
 }
 record Shared(Account owner,Account member,String id,String eventId){}
 Shared shared()throws Exception{var a=account();var b=account();status(200,call("/api/service/consents",Map.of("consents",required()),a.token()));String eventId=UUID.randomUUID().toString();var event=Map.of("id",eventId,"name","저녁","people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","모임원")),"expenses",List.of(Map.of("id","meal","name","저녁 식사","date","2026-12-01","payer","a","amount",90000,"items",List.of(Map.of("mode","equal","amount",90000,"people",List.of("a","b"))))),"payments",List.of());status(200,call("/api/account-data",Map.of("expectedRevision",0,"data",Map.of("friends",List.of(),"groups",List.of(),"events",List.of(event))),a.token()));var invite=call("/api/shared-groups/invitations",Map.of("eventId",eventId,"ownerMemberId","a","memberId","b","recipientId",b.id()),a.token());status(200,invite);String id=json(invite).path("groupId").asText();status(200,call("/api/shared-groups/invitations/"+json(invite).path("id").asText()+"/accept",Map.of(),b.token()));return new Shared(a,b,id,eventId);}
 @Test @Order(9) void reportAndBlockDoNotChangeMoneyAndRejectOutsiders()throws Exception{
  var s=shared();var outsider=account();String before=jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id());
  var report=Map.of("groupId",s.id(),"memberId","a","reason","inappropriate","detail","표시 내용 검토 요청","requestId",UUID.randomUUID().toString());status(404,call("/api/service/reports",report,outsider.token()));String rid=json(call("/api/service/reports",report,s.member().token())).path("id").asText();assertEquals(rid,json(call("/api/service/reports",report,s.member().token())).path("id").asText());status(200,call("/api/service/blocks",Map.of("groupId",s.id(),"memberId","a"),s.member().token()));assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM user_block WHERE user_id=? AND target_user_id=?",Integer.class,s.member().id(),s.owner().id()));assertEquals(before,jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id()));status(403,call("/api/member-friends/requests",Map.of("email",jdbc.queryForObject("SELECT email FROM local_account WHERE user_id=?",String.class,s.owner().id())),s.member().token()));status(200,call("/api/shared-groups/"+s.id(),null,s.member().token()));
  assertEquals("45000",json(call("/api/service/settlements",null,s.member().token())).path("pay").asText());assertEquals("45000",json(call("/api/service/settlements",null,s.owner().token())).path("receive").asText());
  var operator=account();jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",operator.id());status(200,call("/api/service/admin/reports/"+rid+"/redact",Map.of(),operator.token()));var after=json(call("/api/shared-groups/"+s.id(),null,s.owner().token()));assertEquals("표시 제한된 이름",after.path("people").get(0).path("name").asText());assertEquals(mapper.readTree(before).path("events").get(0).path("expenses"),after.path("expenses"));assertEquals("45000",json(call("/api/service/settlements",null,s.member().token())).path("pay").asText());
 }
 @Test @Order(10) void leavingArchivesOnlyOwnSnapshotAndTransferPreservesExactFinancialRecords()throws Exception{
  var s=shared();var original=json(call("/api/shared-groups/"+s.id(),null,s.owner().token()));status(403,call("/api/service/groups/"+s.id()+"/transfer",Map.of("memberId","a"),s.member().token()));status(200,call("/api/service/groups/"+s.id()+"/transfer",Map.of("memberId","b"),s.owner().token()));assertEquals(s.member().id(),jdbc.queryForObject("SELECT owner_user_id FROM shared_group WHERE id=?",String.class,s.id()));var moved=json(call("/api/shared-groups/"+s.id(),null,s.member().token()));assertEquals(original.path("expenses"),moved.path("expenses"));assertEquals(original.path("people"),moved.path("people"));assertEquals(original.path("payments"),moved.path("payments"));status(200,call("/api/service/groups/"+s.id()+"/leave",Map.of(),s.owner().token()));status(200,call("/api/service/groups/"+s.id()+"/leave",Map.of(),s.owner().token()));status(404,call("/api/shared-groups/"+s.id(),null,s.owner().token()));assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM user_group_archive WHERE user_id=?",Integer.class,s.owner().id()));assertEquals(original.path("expenses"),json(call("/api/service/groups/archive",null,s.owner().token())).get(0).path("expenses"));
 }
 @Test @Order(11) void unfinishedOwnerDeletionRequiresDesignationAndAtomicallyTransfersBeforeDeleting()throws Exception{
  var s=shared();String before=jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id());status(400,call("/api/service/deletion",Map.of("password","wrong","confirmed",true),s.owner().token()));status(400,call("/api/service/deletion",Map.of("password","password1234","confirmed",false),s.owner().token()));
  status(409,call("/api/service/deletion",Map.of("password","password1234","confirmed",true),s.owner().token()));
  assertEquals(before,jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id()));
  var preview=call("/api/service/deletion",null,s.owner().token());status(200,preview);assertTrue(json(preview).path("policyReady").asBoolean());assertEquals("b",json(preview).path("ownedGroups").get(0).path("successors").get(0).path("memberId").asText());
  var response=call("/api/service/deletion",Map.of("password","password1234","confirmed",true,"successors",Map.of(s.id(),"b")),s.owner().token());status(200,response);assertEquals("completed",json(response).path("status").asText());
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM local_account WHERE user_id=?",Integer.class,s.owner().id()));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM auth_session WHERE user_id=?",Integer.class,s.owner().id()));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_data WHERE user_id=?",Integer.class,s.owner().id()));
  status(401,call("/api/auth/me",null,s.owner().token()));status(401,call("/api/service/deletion",Map.of("password","password1234","confirmed",true),s.owner().token()));
  var moved=call("/api/shared-groups/"+s.id(),null,s.member().token());status(200,moved);assertEquals(mapper.readTree(before).path("events").get(0).path("expenses"),json(moved).path("expenses"));assertEquals("45000",json(call("/api/service/settlements",null,s.member().token())).path("pay").asText());
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND kind='owner_transferred'",Integer.class,s.member().id()));
  var admin=account();jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",admin.id());String id=json(response).path("id").asText();status(409,call("/api/service/admin/deletions/"+id,Map.of("body","완료 건 수정 불가"),admin.token()));
 }
 @Test @Order(12) void revokedAndExpiredTokensCannotReadSupportOrModifySettings()throws Exception{
  var a=account();status(204,call("/api/auth/logout",Map.of(),a.token()));status(401,call("/api/service/profile",null,a.token()));status(401,call("/api/service/tickets",null,a.token()));
  var b=account();jdbc.update("UPDATE auth_session SET expires_at=UTC_TIMESTAMP(6)-INTERVAL 1 DAY WHERE user_id=?",b.id());status(401,call("/api/service/notification-settings",null,b.token()));
 }
 @Test @Order(13) void invalidInquiryAttachmentRollsBackAndDiagnosticSecretsAreNotStored()throws Exception{
  var a=account();String key=UUID.randomUUID().toString();var input=new LinkedHashMap<String,Object>();input.put("type","bug");input.put("title","첨부 검증");input.put("body","본문");input.put("requestId",key);input.put("images",List.of(Base64.getEncoder().encodeToString("<svg>unsafe</svg>".getBytes())));status(400,call("/api/service/tickets",input,a.token()));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM support_ticket WHERE user_id=? AND idempotency_key=?",Integer.class,a.id(),key));input.remove("images");input.put("appVersion",a.token());input.put("osName","password1234");String id=json(call("/api/service/tickets",input,a.token())).path("id").asText();assertNull(jdbc.queryForObject("SELECT app_version FROM support_ticket WHERE id=?",String.class,id));assertNull(jdbc.queryForObject("SELECT os_name FROM support_ticket WHERE id=?",String.class,id));
 }
 @Test @Order(14) void legacyPostingRequiresRealConsentAndWithdrawalBlocksFurtherWrites()throws Exception{
  var a=account();var data=Map.of("friends",List.of(),"groups",List.of(),"events",List.of());var save=Map.of("expectedRevision",0,"data",data);status(403,call("/api/account-data",save,a.token()));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_data WHERE user_id=?",Integer.class,a.id()));status(200,call("/api/service/consents",Map.of("consents",required()),a.token()));status(200,call("/api/account-data",save,a.token()));status(200,call("/api/service/consents",Map.of("consents",List.of(Map.of("documentId",terms,"accepted",false))),a.token()));status(403,call("/api/account-data",Map.of("expectedRevision",1,"data",data),a.token()));assertEquals(1,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Integer.class,a.id()));status(200,call("/api/service/deletion",null,a.token()));
 }
 @Test @Order(15) void publicNicknameFilterRejectsConfiguredExpressionsWithoutWriting()throws Exception{
  var a=account();jdbc.update("INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('moderation',?,UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE payload=VALUES(payload)","{\"blockedWords\":[\"금지표현테스트\"]}");
  try{status(400,call("/api/auth/me",Map.of("fullName","금지표현테스트"),a.token()));assertEquals("테스트 성명",jdbc.queryForObject("SELECT nickname FROM `user` WHERE id=?",String.class,a.id()));}finally{jdbc.update("UPDATE service_configuration SET payload='{}' WHERE config_key='moderation'");}
 }
 @Test @Order(16) void fourteenPolicyRejectsMissingConfirmationAndContradictoryBirthDateWithoutGuardianFeatures()throws Exception{
  var r=registration();r.remove("ageConfirmed");status(400,call("/api/auth/register",r,null));r.put("ageConfirmed",true);var all=new ArrayList<>(required());all.add(Map.of("documentId",optional,"accepted",true));r.put("consents",all);var birthday=java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).minusYears(14);r.put("birthDate",birthday.plusDays(1).toString());status(400,call("/api/auth/register",r,null));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM local_account WHERE email=?",Integer.class,r.get("email")));r.put("birthDate",birthday.toString());status(200,call("/api/auth/register",r,null));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('guardian_consent','user_age_declaration')",Integer.class));status(404,call("/api/service/guardian/request",Map.of(),null));
 }
 @Test @Order(17) void infrastructureHealthAndAdminReadinessAreSeparateAndDoNotClaimReleaseCompletion()throws Exception{
  status(200,call("/health/live",null,null));status(200,call("/health/ready",null,null));var a=account();status(403,call("/api/service/admin/readiness",null,a.token()));jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",a.id());var response=call("/api/service/admin/readiness",null,a.token());status(200,response);assertFalse(json(response).path("ready").asBoolean());assertTrue(json(response).path("checks").path("agePolicyFourteen").asBoolean());assertTrue(json(response).path("checks").path("actualAccountDeletionImplemented").asBoolean());assertFalse(response.body().contains("password1234"));
 }
 @Test @Order(18) void administrativeQueuePagesAndSearchDoNotLoseTiedTimestampsOrExposeToUsers()throws Exception{
  var a=account();status(403,call("/api/service/admin/queue?section=tickets",null,a.token()));jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",a.id());String prefix="queue-"+UUID.randomUUID();var time=java.time.LocalDateTime.of(2026,1,1,0,0);
  for(int i=0;i<205;i++)jdbc.update("INSERT INTO support_ticket(id,user_id,ticket_type,title,body,status,idempotency_key,created_at,updated_at) VALUES (?,?,'service',?,'fixture','received',?,?,?)",UUID.randomUUID().toString(),a.id(),prefix+"-"+i,UUID.randomUUID().toString(),time,time);
  var seen=new HashSet<String>();String cursor="";int pages=0;do{var response=call("/api/service/admin/queue?section=tickets&status=received&search="+prefix+"&limit=30&cursor="+cursor,null,a.token());status(200,response);var body=json(response);for(var item:body.path("items"))assertTrue(seen.add(item.path("id").asText()));cursor=body.path("nextCursor").isNull()?null:body.path("nextCursor").asText();pages++;assertTrue(pages<10);}while(cursor!=null);assertEquals(205,seen.size());assertEquals(7,pages);status(400,call("/api/service/admin/queue?section=tickets&cursor=invalid",null,a.token()));status(400,call("/api/service/admin/queue?section=local_account",null,a.token()));
 }
 @Test @Order(20) void deletionArchivesUnpaidAndCompletedTripsWithoutFabricatingPayments()throws Exception{
  var a=account();var second=auth.login(a.email(),"password1234");
  var unpaid=mapper.valueToTree(Map.of("id","unpaid","name","여행","type","trip","closed",true,"people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","이름 멤버")),"expenses",List.of(Map.of("id","meal","payer","a","amount",90000,"items",List.of(Map.of("mode","equal","amount",90000,"people",List.of("a","b"))))),"payments",List.of()));
  var complete=((tools.jackson.databind.node.ObjectNode)unpaid).deepCopy();complete.put("id","complete").put("settlementFinalized",true);complete.set("payments",mapper.valueToTree(List.of(Map.of("id","paid","from","b","to","a","amount",45000))));
  jdbc.update("INSERT INTO account_data_head(user_id,revision) VALUES (?,1)",a.id());jdbc.update("INSERT INTO account_data(user_id,revision,payload,created_at) VALUES (?,1,?,UTC_TIMESTAMP(6))",a.id(),mapper.writeValueAsString(Map.of("friends",List.of(),"groups",List.of(),"events",List.of(unpaid,complete))));
  var response=call("/api/service/deletion",Map.of("password","password1234","confirmed",true,"successors",Map.of()),a.token());status(200,response);String request=json(response).path("id").asText();assertEquals("completed",json(response).path("status").asText());
  for(var original:List.of(unpaid,complete)){
   var archived=mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_settlement_archive WHERE deletion_request_id=? AND event_id=?",String.class,request,original.path("id").asText()));
   assertEquals(original.path("people"),archived.path("people"));assertEquals(original.path("expenses"),archived.path("expenses"));assertEquals(original.path("payments"),archived.path("payments"));assertEquals(original.path("settlementFinalized"),archived.path("settlementFinalized"));assertEquals(SettlementCalculation.transfers(original),SettlementCalculation.transfers(archived));
  }
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_data WHERE user_id=?",Integer.class,a.id()));status(401,call("/api/auth/me",null,(String)second.get("accessToken")));status(401,call("/api/auth/login",Map.of("email",a.email(),"password","password1234"),null));
 }
 @Test @Order(21) void concurrentDeletionCannotArchiveOrCompleteTheSameAccountTwice()throws Exception{
  var a=account();String token=a.token();var body=Map.of("password","password1234","confirmed",true,"successors",Map.of());
  try(var pool=Executors.newFixedThreadPool(2)){
   Callable<HttpResponse<String>> job=()->call("/api/service/deletion",body,token);var results=pool.invokeAll(List.of(job,job));int completed=0;
   for(var future:results){var response=future.get();if(response.statusCode()==200){assertEquals("completed",json(response).path("status").asText());completed++;}else assertTrue(Set.of(400,401).contains(response.statusCode()),response.body());}
   assertEquals(1,completed);
  }
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_deletion_request WHERE user_id=? AND status='completed'",Integer.class,a.id()));assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM auth_session WHERE user_id=?",Integer.class,a.id()));
 }
 @Test @Order(22) void clearingLastExpenseThenDeletingEmptySharedGroupRevokesAllAccess()throws Exception{
  var s=shared();var data=mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id()));
  var removed=data.deepCopy();((tools.jackson.databind.node.ArrayNode)removed.path("events")).remove(0);
  status(409,call("/api/account-data",Map.of("expectedRevision",1,"data",removed),s.owner().token()));
  var event=(tools.jackson.databind.node.ObjectNode)data.path("events").get(0);event.putArray("expenses");event.put("closed",true);((tools.jackson.databind.node.ArrayNode)event.path("people")).addObject().put("id","guest").put("name","이름 멤버");
  status(200,call("/api/account-data",Map.of("expectedRevision",1,"data",data),s.owner().token()));
  var link=call("/api/shared-groups/join-links",Map.of("eventId",s.eventId(),"ownerMemberId","a","memberIds",List.of("guest")),s.owner().token());status(200,link);
  status(200,call("/api/account-data",Map.of("expectedRevision",2,"data",removed),s.owner().token()));
  for(String table:List.of("shared_group_member","group_invitation","group_join_link","group_join_link_slot","settlement_reminder"))assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM "+table+" WHERE group_id=?",Integer.class,s.id()),table);
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group WHERE id=?",Integer.class,s.id()));status(404,call("/api/shared-groups/"+s.id(),null,s.member().token()));
  assertEquals(0,json(call("/api/account-data",null,s.owner().token())).path("data").path("events").size());
 }
 @Test @Order(23) void centralizedCorsKeepsApprovedOriginsAndRejectsUnapprovedOrigins()throws Exception{
  for(String origin:List.of("http://localhost:8081","https://unapproved.example.test")){
   var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/auth/login")).header("Origin",origin).header("Access-Control-Request-Method","POST").header("Access-Control-Request-Headers","content-type").method("OPTIONS",HttpRequest.BodyPublishers.noBody()).build();
   var response=client.send(request,HttpResponse.BodyHandlers.ofString());
   if(origin.startsWith("http://localhost")){status(200,response);assertEquals(origin,response.headers().firstValue("Access-Control-Allow-Origin").orElse(""));}
   else{status(403,response);assertTrue(response.headers().firstValue("Access-Control-Allow-Origin").isEmpty());}
  }
 }
 @Test @Order(24) void personalLedgerCrudIsPrivateIdempotentAndPreservesSharedDocuments()throws Exception{
  var s=shared();String original=jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id());
  String id=UUID.randomUUID().toString();String day=java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).toString();
  var entry=new HashMap<String,Object>(Map.of("id",id,"expectedRevision",0,"kind","expense","amount",12000,"category","meal","date",day,"title","개인 점심 검증","memo","PRIVATE-LEDGER-ONLY"));
  status(200,call("/api/ledger/entries",entry,s.owner().token()));status(200,call("/api/ledger/entries",entry,s.owner().token()));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry WHERE user_id=? AND id=?",Integer.class,s.owner().id(),id));
  status(404,call("/api/ledger/entries/"+id,null,s.member().token()));status(401,call("/api/ledger/entries?month="+day.substring(0,7),null,null));
  assertFalse(call("/api/shared-groups/"+s.id(),null,s.member().token()).body().contains("PRIVATE-LEDGER-ONLY"));
  assertEquals(original,jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,s.owner().id()));
  entry.put("expectedRevision",1);entry.put("amount",15000);entry.put("date","2026-01-01");
  status(200,call("/api/ledger/entries/"+id,entry,s.owner().token()));status(409,call("/api/ledger/entries/"+id,entry,s.owner().token()));
  assertEquals(15000,jdbc.queryForObject("SELECT amount FROM personal_ledger_entry WHERE user_id=? AND id=?",Long.class,s.owner().id(),id));
  assertTrue(json(call("/api/ledger/entries?month=2026-01",null,s.owner().token())).path("items").toString().contains(id));
  status(409,call("/api/ledger/entries/"+id+"/delete",Map.of("expectedRevision",1),s.owner().token()));
  status(200,call("/api/ledger/entries/"+id+"/delete",Map.of("expectedRevision",2),s.owner().token()));
  status(404,call("/api/ledger/entries/"+id,null,s.owner().token()));
  assertEquals("",jdbc.queryForObject("SELECT memo FROM personal_ledger_entry WHERE user_id=? AND id=?",String.class,s.owner().id(),id));
 }
 @Test @Order(25) void liveSnapshotsVerifyPersonalAndGroupConsumptionWithoutDuplicatedSettlementIncome()throws Exception{
  var a=account();status(200,call("/api/service/consents",Map.of("consents",required()),a.token()));
  String day=java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).toString(),self="self:"+a.id();
  var people=List.of(Map.of("id",self,"name","나"),Map.of("id","b","name","친구 나"),Map.of("id","c","name","친구 다"),Map.of("id","d","name","친구 라"));
  var expense=mapper.valueToTree(Map.of("id","meal","name","네 명의 저녁","date",day,"payer",self,"amount",120000,"category","meal","items",List.of(Map.of("mode","equal","amount",120000,"people",List.of(self,"b","c","d")))));
  var event=mapper.createObjectNode().put("id","ledger-live-group").put("name","가계부 연동 검증").put("closed",false);
  event.set("people",mapper.valueToTree(people));event.putArray("expenses").add(expense);event.putArray("payments");
  var data=mapper.createObjectNode();data.putArray("friends");data.putArray("groups");data.putArray("events").add(event);
  status(200,call("/api/account-data",Map.of("expectedRevision",0,"data",data),a.token()));
  status(200,call("/api/ledger/entries",Map.of("id","live-personal","expectedRevision",0,"kind","expense","amount",5000,"category","cafe","date",day,"title","나만의 커피","memo","개인 메모"),a.token()));
  var snapshots=new ArrayList<Map<String,Object>>();
  captureLedgerSnapshot(snapshots,a,day,35000,90000);
  for(String from:List.of("b","c","d"))event.withArray("payments").addObject().put("id",from).put("from",from).put("to",self).put("amount",30000).put("kind","interim").put("at",day+"T01:00:00Z");
  status(200,call("/api/account-data",Map.of("expectedRevision",1,"data",data),a.token()));captureLedgerSnapshot(snapshots,a,day,35000,0);
  for(var payment:event.path("payments"))((tools.jackson.databind.node.ObjectNode)payment).put("voided",true);
  status(200,call("/api/account-data",Map.of("expectedRevision",2,"data",data),a.token()));captureLedgerSnapshot(snapshots,a,day,35000,90000);
  event.putArray("expenses");
  status(200,call("/api/account-data",Map.of("expectedRevision",3,"data",data),a.token()));captureLedgerSnapshot(snapshots,a,day,5000,0);
  java.nio.file.Files.writeString(java.nio.file.Path.of("build/integrated-ledger-live.json"),mapper.writeValueAsString(snapshots));
 }
 void captureLedgerSnapshot(List<Map<String,Object>> output,Account a,String day,long expense,long receive)throws Exception{
  var account=json(call("/api/account-data",null,a.token())).path("data");
  assertEquals(account,mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",String.class,a.id())));
  var personal=json(call("/api/ledger/entries?month="+day.substring(0,7),null,a.token())).path("items");
  assertEquals(5000,jdbc.queryForObject("SELECT amount FROM personal_ledger_entry WHERE user_id=? AND id='live-personal'",Long.class,a.id()));
  assertEquals(Long.toString(receive),json(call("/api/service/settlements",null,a.token())).path("receive").asText());
  output.add(Map.of("userId",a.id(),"month",day.substring(0,7),"today",day,"personalEntries",personal,"events",account.path("events"),"expectedExpense",expense,"expectedReceive",receive));
 }
 @Test @Order(26) void userCategoriesArePrivateAndHiddenCategoriesPreserveLedgerHistoryUntilAccountDeletion()throws Exception{
  var a=account();var other=account();String id="c_"+UUID.randomUUID().toString().replace("-","").substring(0,30),entryId=UUID.randomUUID().toString();
  var category=new HashMap<String,Object>(Map.of("id",id,"kind","expense","label","반려동물","expectedRevision",0,"archived",false));
  status(200,call("/api/expense-categories",category,a.token()));status(200,call("/api/expense-categories",category,a.token()));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM expense_category WHERE user_id=?",Integer.class,a.id()));
  assertEquals(0,json(call("/api/expense-categories",null,other.token())).path("items").size());
  var expense=new HashMap<String,Object>(Map.of("id",entryId,"expectedRevision",0,"kind","expense","amount",5000,"category",id,"date","2026-01-01","title","사료","memo","개인 분류"));
  status(400,call("/api/ledger/entries",expense,other.token()));status(200,call("/api/ledger/entries",expense,a.token()));
  category.put("expectedRevision",1);category.put("label","반려동물 생활");status(200,call("/api/expense-categories/"+id,category,a.token()));
  category.put("expectedRevision",2);category.put("archived",true);status(200,call("/api/expense-categories/"+id,category,a.token()));
  assertEquals(id,json(call("/api/ledger/entries/"+entryId,null,a.token())).path("category").asText());
  expense.put("id",UUID.randomUUID().toString());status(400,call("/api/ledger/entries",expense,a.token()));
  status(200,call("/api/service/deletion",Map.of("password","password1234","confirmed",true,"successors",Map.of()),a.token()));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM expense_category WHERE user_id=?",Integer.class,a.id()));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry WHERE user_id=?",Integer.class,a.id()));
 }
 @Test @Order(19) void reportedExpenseCanBeRedactedWithoutChangingMoneyOrParticipants()throws Exception{
  var s=shared();var before=json(call("/api/shared-groups/"+s.id(),null,s.owner().token()));var operator=account();jdbc.update("INSERT INTO admin_user VALUES (?,UTC_TIMESTAMP(6))",operator.id());var report=Map.of("groupId",s.id(),"expenseId","meal","reason","privacy","detail","지출 제목 검토 요청","requestId",UUID.randomUUID().toString());String id=json(call("/api/service/reports",report,s.member().token())).path("id").asText();status(200,call("/api/service/admin/reports/"+id+"/redact",Map.of(),operator.token()));var after=json(call("/api/shared-groups/"+s.id(),null,s.member().token()));assertEquals("표시 제한된 지출",after.path("expenses").get(0).path("name").asText());assertEquals(before.path("people"),after.path("people"));assertEquals(before.path("payments"),after.path("payments"));assertEquals(SettlementCalculation.transfers(before),SettlementCalculation.transfers(after));
 }
}
