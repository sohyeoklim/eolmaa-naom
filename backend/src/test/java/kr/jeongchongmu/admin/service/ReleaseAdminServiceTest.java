package kr.jeongchongmu.admin.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.admin.controller.ReleaseAdminController;
import kr.jeongchongmu.admin.dto.*;
import kr.jeongchongmu.auth.service.*;
import kr.jeongchongmu.global.config.ServiceJsonNames;
import kr.jeongchongmu.global.exception.ServiceApiErrors;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.moderation.service.ModerationService;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.support.service.SupportService;
import kr.jeongchongmu.user.service.AccountLifecycleService;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ReleaseAdminServiceTest {
 JdbcTemplate jdbc;ReleaseAdminService admin;MockMvc mvc;ServiceAccess access;LegalService legal;
 final ObjectMapper mapper=new ObjectMapper();
 @BeforeEach void setup()throws Exception{
  jdbc=new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa",""));
  jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,nickname VARCHAR(50),deleted_at DATETIME(6))");
  for(String statement:Files.readString(Path.of("src/main/resources/db/migration/mysql/V16__account_support_and_release.sql")).split(";"))if(!statement.isBlank())jdbc.execute(statement);
  for(String user:List.of("admin","member"))jdbc.update("INSERT INTO `user` VALUES (?,?,NULL)",user,user);
  jdbc.update("INSERT INTO admin_user VALUES ('admin',CURRENT_TIMESTAMP)");
  jdbc.execute("CREATE TABLE account_notification(id CHAR(36) PRIMARY KEY,user_id CHAR(36),kind VARCHAR(40),title VARCHAR(100),body VARCHAR(500),event_id VARCHAR(128),created_at DATETIME(6))");
  var auth=mock(AuthService.class);when(auth.me(any())).thenAnswer(call->{String value=call.getArgument(0);if("Bearer admin".equals(value))return Map.of("id","admin");if("Bearer member".equals(value))return Map.of("id","member");throw new ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED);});
  jdbc.execute("ALTER TABLE admin_audit ADD COLUMN source_ip VARCHAR(64)");
  jdbc.execute("ALTER TABLE admin_audit ADD COLUMN request_method VARCHAR(16)");
  jdbc.execute("ALTER TABLE admin_audit ADD COLUMN request_path VARCHAR(300)");
  jdbc.execute("ALTER TABLE moderation_report ADD COLUMN resolved_at DATETIME(6)");
  access=new ServiceAccess(jdbc,auth,"");legal=new LegalService(jdbc,mapper);
  var push=mock(NotificationPush.class);admin=new ReleaseAdminService(jdbc,access,mapper,push);
  mvc=MockMvcBuilders.standaloneSetup(new ReleaseAdminController(access,new SupportService(jdbc,access),admin,mock(ModerationService.class),mock(AccountLifecycleService.class),new ReleaseReadiness(legal,mock(AuthEmailSender.class),push,"")))
   .setControllerAdvice(new ServiceApiErrors(),new ServiceJsonNames()).build();
 }
 Map<String,Object> settings(){return new HashMap<>(Map.of("name","임소혁","operatorType","개인","contactEmail","jeongchongmu00@gmail.com","privacyOfficer","임소혁","retentionDetails","테스트에서만 사용하는 확정 보관 정책","processors","없음","overseasTransfers","없음","thirdParties","테스트 모임 참여자에 대한 제공 현황","minimumAge",14,"legalReviewed",true));}
 LegalDocumentRequest document(String body,boolean published){return new LegalDocumentRequest("terms","v1","서비스 이용약관",body,"2027-01-01T00:00:00+09:00",true,true,published);}

 @Test void configurationReadAndWriteRequireAdminAndDoNotExposeOtherKeys()throws Exception{
  admin.configuration("admin","moderation",Map.of("blockedWords",List.of("금지 표현")));
  mvc.perform(get("/api/service/admin/configuration/moderation")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/service/admin/configuration/moderation").header("Authorization","Bearer member")).andExpect(status().isForbidden());
  mvc.perform(post("/api/service/admin/configuration/moderation").header("Authorization","Bearer member").contentType("application/json").content("{\"blockedWords\":[]}")).andExpect(status().isForbidden());
  mvc.perform(get("/api/service/admin/configuration/moderation").header("Authorization","Bearer admin")).andExpect(status().isOk()).andExpect(jsonPath("$.blockedWords[0]").value("금지 표현"));
  mvc.perform(get("/api/service/admin/configuration/secrets").header("Authorization","Bearer admin")).andExpect(status().isBadRequest());
  assertEquals("금지 표현",admin.configuration("admin","moderation").path("blockedWords").get(0).asText());
  assertTrue(jdbc.queryForObject("SELECT COUNT(*) FROM admin_audit WHERE action='config.read'",Integer.class)>0);
 }
 @Test void unconfirmedOperatorSettingsMayBeSavedButCannotClaimReview(){
  var values=settings();values.put("legalReviewed",false);values.put("retentionDetails","");values.put("processors","");admin.configuration("admin","operator",values);
  assertFalse(admin.operator().path("legalReviewed").asBoolean());
  values.put("legalReviewed",true);assertThrows(ResponseStatusException.class,()->admin.configuration("admin","operator",values));
  assertFalse(admin.operator().path("legalReviewed").asBoolean());
  var invalid=settings();invalid.put("legalReviewed","true");assertThrows(ResponseStatusException.class,()->admin.configuration("admin","operator",invalid));
  for(String retired:List.of("deletionMode","deletionPolicyReviewed","deletionPolicyVersion")){
   var obsolete=settings();obsolete.put(retired,retired.equals("deletionPolicyReviewed")?true:"old");
   assertEquals(400,assertThrows(ResponseStatusException.class,()->admin.configuration("admin","operator",obsolete)).getStatusCode().value());
  }
  assertFalse(admin.operator().path("legalReviewed").asBoolean());
 }
 @Test void incompleteLegalContentStaysUnpublishedAndPublishedVersionCannotBeOverwritten(){
  admin.configuration("admin","operator",settings());
  String id=admin.document("admin",null,document("시행일 {{effectiveDate}}",false));
  assertThrows(ResponseStatusException.class,()->admin.document("admin",id,document("시행일 {{effectiveDate}}",true)));
  assertFalse(jdbc.queryForObject("SELECT published FROM legal_document WHERE id=?",Boolean.class,id));
  admin.document("admin",id,document("확정된 서비스 이용약관 본문",true));
  assertThrows(ResponseStatusException.class,()->admin.document("admin",id,document("변경한 본문",false)));
  assertEquals("확정된 서비스 이용약관 본문",jdbc.queryForObject("SELECT body FROM legal_document WHERE id=?",String.class,id));
  assertTrue(legal.current().isEmpty());
  assertThrows(ResponseStatusException.class,()->admin.document("admin",null,new LegalDocumentRequest("privacy","v1","처리방침","확정 본문",null,true,false,true)));
 }
 @Test void operatorPublicationApprovalDoesNotAssertProfessionalLegalReview(){
  var values=settings();values.put("legalReviewed",false);values.put("publicationApproved",true);
  admin.configuration("admin","operator",values);
  assertFalse(admin.operator().path("legalReviewed").asBoolean());assertTrue(admin.operator().path("publicationApproved").asBoolean());
  String id=admin.document("admin",null,document("게시 승인된 서비스 이용약관 본문",true));
  assertTrue(jdbc.queryForObject("SELECT published FROM legal_document WHERE id=?",Boolean.class,id));
  values.put("processors","미정");assertThrows(ResponseStatusException.class,()->admin.configuration("admin","operator",values));
 }
 @Test void seededDocumentsMatchReviewableFilesAndNeverChooseAnEffectiveDate()throws Exception{
  String sql=Files.readString(Path.of("src/main/resources/db/migration/mysql/V28__publication_documents_and_operator.sql"));
  jdbc.execute(sql.substring(0,sql.indexOf("-- Only fill")).replace("UTC_TIMESTAMP(6)","CURRENT_TIMESTAMP"));
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V30__remove_profile_images.sql")).replace("UTC_TIMESTAMP(6)","CURRENT_TIMESTAMP"));
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V34__remove_retired_expense_placeholder.sql")).replace("UTC_TIMESTAMP(6)","CURRENT_TIMESTAMP"));
  assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE version='2026-12-04' AND published=FALSE AND effective_at IS NULL",Integer.class));
  assertFalse(jdbc.queryForObject("SELECT reconfirm FROM legal_document WHERE document_type='optional_profile'",Boolean.class));
  for(var entry:Map.of("terms","TERMS.md","privacy","PRIVACY.md","optional_profile","OPTIONAL-PROFILE.md").entrySet()){
   String body=jdbc.queryForObject("SELECT body FROM legal_document WHERE document_type=? AND version=?",String.class,entry.getKey(),entry.getKey().equals("privacy")?"2026-12-04.1":"2026-12-04");
   String archived=entry.getKey().equals("terms")?"archive/TERMS-2026-12-04.md":entry.getKey().equals("privacy")?"archive/PRIVACY-2026-12-04.1.md":entry.getValue();
   assertEquals(Files.readString(Path.of("../docs/legal",archived)).trim(),body);
   assertTrue(body.contains("jeongchongmu00@gmail.com"));assertTrue(body.contains("{{effectiveDate}}"));
  }
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE document_type='privacy' AND version='2026-12-04.1' AND published=FALSE AND effective_at IS NULL",Integer.class));
 }
 @Test void readinessDistinguishesConfigurationFromManualReleaseVerification(){
  var mail=mock(AuthEmailSender.class);when(mail.configured()).thenReturn(true);var push=mock(NotificationPush.class);when(push.enabled()).thenReturn(true);
  var fake=mock(LegalService.class);when(fake.current()).thenReturn(List.of(Map.of("type","terms"),Map.of("type","privacy")));when(fake.operator()).thenReturn(mapper.valueToTree(settings()));
  var result=new ReleaseReadiness(fake,mail,push,"https://jeongchongmu.example.org").check();
  assertEquals(true,result.get("configurationReady"));assertEquals(false,result.get("ready"));assertFalse(((List<?>)result.get("manualChecks")).isEmpty());
 }
 @Test void auditSearchIncludesActorAndVersionPolicyRejectsMissingRealUpdateUrl(){
  admin.configuration("admin","moderation",Map.of("blockedWords",List.of()));
  var result=admin.queue("admin","audit",null,"admin",null,30);
  var rows=(List<?>)result.get("items");assertFalse(rows.isEmpty());assertEquals("admin",((Map<?,?>)rows.getFirst()).get("admin_id"));
  assertThrows(ResponseStatusException.class,()->admin.version("admin","android",new VersionPolicyRequest("2.0.0","1.0.0",null,"업데이트")));
 }
}
