package kr.jeongchongmu.legal.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.admin.dto.LegalDocumentRequest;
import kr.jeongchongmu.admin.service.ReleaseAdminService;
import kr.jeongchongmu.admin.service.ReleaseReadiness;
import kr.jeongchongmu.auth.controller.AuthController;
import kr.jeongchongmu.auth.repository.AuthRepository;
import kr.jeongchongmu.auth.service.*;
import kr.jeongchongmu.global.config.ServiceJsonNames;
import kr.jeongchongmu.global.exception.ServiceApiErrors;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.legal.controller.*;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.user.service.UserProfileService;
import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

public class TestLegalDocumentsTest {
 JdbcTemplate jdbc;
 final ObjectMapper mapper=new ObjectMapper();

 public static String dateFormat(java.sql.Date date,String format){return date==null?null:date.toLocalDate().toString();}
 @BeforeEach void setup()throws Exception{
  jdbc=new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa",""));
  jdbc.execute("CREATE ALIAS DATE_FORMAT FOR 'kr.jeongchongmu.legal.service.TestLegalDocumentsTest.dateFormat'");
  jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,full_name VARCHAR(50),nickname VARCHAR(50),birth_date DATE,birth_year INT,gender VARCHAR(20),created_at DATETIME(6),updated_at DATETIME(6),deleted_at DATETIME(6))");
  jdbc.execute("CREATE TABLE local_account(user_id CHAR(36) PRIMARY KEY,email VARCHAR(254) UNIQUE,password_hash VARCHAR(100),email_verified_at DATETIME(6),created_at DATETIME(6))");
  jdbc.execute("CREATE TABLE auth_session(token_hash CHAR(64) PRIMARY KEY,user_id CHAR(36),created_at DATETIME(6),expires_at DATETIME(6))");
  for(String file:List.of("V16__account_support_and_release.sql","V19__consent_change_history.sql"))
   for(String sql:Files.readString(Path.of("src/main/resources/db/migration/mysql",file)).split(";"))if(!sql.isBlank())jdbc.execute(sql);
 }
 LegalService legal(boolean enabled){var fixtures=new TestLegalDocuments(jdbc,enabled);fixtures.initialize();return new LegalService(jdbc,mapper,fixtures);}
 MockMvc mvc(LegalService legal){
  var auth=new AuthService(new AuthRepository(jdbc));
  return MockMvcBuilders.standaloneSetup(new AuthController(auth,new AuthRegistrationService(auth,legal),mock(UserProfileService.class)),new LegalController(mock(ServiceAccess.class),legal),new PublicServiceController(legal))
   .setControllerAdvice(new ServiceApiErrors(),new ServiceJsonNames()).build();
 }
 List<Map<String,Object>> decisions(LegalService legal,boolean optional){return legal.current().stream().map(d->Map.<String,Object>of("documentId",d.get("id"),"accepted",Boolean.TRUE.equals(d.get("required"))||optional)).toList();}
 @Test void publishedReleaseEnablesRealSignupWithoutDocumentReadingTracking()throws Exception {
  try(var connection=jdbc.getDataSource().getConnection()){
   var context=mock(org.flywaydb.core.api.migration.Context.class);when(context.getConnection()).thenReturn(connection);
   new kr.jeongchongmu.global.config.migration.V36__formal_registration_documents().migrate(context);
   var migration=new kr.jeongchongmu.global.config.migration.V38__publish_registration_policy();migration.migrate(context);
   assertNotNull(migration.getChecksum());
  }
  var legal=legal(false);var mvc=mvc(legal);
  mvc.perform(get("/api/service/legal")).andExpect(status().isOk()).andExpect(jsonPath("$.registrationReady").value(true)).andExpect(jsonPath("$.documents.length()").value(2));
  for(var document:legal.current()){
   assertEquals("2026-12-08.1",document.get("version"));assertEquals(true,document.get("published"));assertEquals(false,document.get("testDocument"));
   String body=(String)document.get("body");assertFalse(body.contains("{{"));
   String file="terms".equals(document.get("type"))?"TERMS.md":"PRIVACY.md";
   assertEquals(Files.readString(Path.of("../docs/legal/archive",file.replace(".md","-2026-12-08.1.md"))).trim(),body);
  }
  assertFalse(legal.operator().path("legalReviewed").asBoolean());assertTrue(legal.operator().path("publicationApproved").asBoolean());
  var request=registration(legal);String registeredEmail=(String)request.get("email");
  var response=mvc.perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(request))).andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isNotEmpty()).andReturn();
  String user=mapper.readTree(response.getResponse().getContentAsString()).path("user").path("id").asText();
  assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=?",Integer.class,user));
  assertEquals(14,jdbc.queryForObject("SELECT minimum_age FROM registration_age_confirmation WHERE user_id=?",Integer.class,user));
  request=registration(legal);request.put("consents",List.of());reject(mvc,request);
  request=registration(legal);request.put("ageConfirmed",false);reject(mvc,request);
  mvc.perform(post("/api/auth/login").contentType("application/json").content(mapper.writeValueAsString(Map.of("email",registeredEmail,"password","testpass1234")))).andExpect(status().isOk());
 }
 Map<String,Object> registration(LegalService legal){return new LinkedHashMap<>(Map.of("email",UUID.randomUUID()+"@example.test","password","testpass1234","fullName","테스트회원","ageConfirmed",true,"consents",decisions(legal,false)));}

 @Test void initializationIsOptInAndDoesNotClaimPublication(){
  var context=new ApplicationContextRunner().withBean(JdbcTemplate.class,()->jdbc).withUserConfiguration(TestLegalDocuments.class);
  context.run(c->{assertFalse(c.getBean(TestLegalDocuments.class).enabled());assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document",Integer.class));});
  context.withPropertyValues("JEONGCHONGMU_TEST_LEGAL_DOCUMENTS=true").run(c->{assertTrue(c.getBean(TestLegalDocuments.class).enabled());assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE published=FALSE AND effective_at IS NULL",Integer.class));});
 }

 @Test void signupLoginAndConsentHistoryWorkWithUnpublishedTestDocuments()throws Exception{
  var legal=legal(true);var mvc=mvc(legal);
  mvc.perform(get("/api/service/legal")).andExpect(status().isOk()).andExpect(jsonPath("$.registrationReady").value(true)).andExpect(jsonPath("$.documents.length()").value(3)).andExpect(jsonPath("$.documents[0].testDocument").value(true));
  for(var document:legal.current()){
   mvc.perform(get("/api/service/legal/"+document.get("type")).param("version",TestLegalDocuments.VERSION)).andExpect(status().isOk()).andExpect(jsonPath("$.published").value(false)).andExpect(jsonPath("$.testDocument").value(true));
  }
  mvc.perform(get("/public/terms")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("개발 테스트용")));
  var request=registration(legal);request.put("birthDate","2000-01-01");request.put("gender","other");request.put("consents",decisions(legal,true));
  var response=mvc.perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(request))).andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isNotEmpty()).andExpect(jsonPath("$.user.fullName").value("테스트회원")).andReturn();
  String user=mapper.readTree(response.getResponse().getContentAsString()).path("user").path("id").asText();
  assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=?",Integer.class,user));
  assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent_event WHERE user_id=?",Integer.class,user));
  assertEquals(14,jdbc.queryForObject("SELECT minimum_age FROM registration_age_confirmation WHERE user_id=?",Integer.class,user));
  mvc.perform(post("/api/auth/login").contentType("application/json").content(mapper.writeValueAsString(Map.of("email",request.get("email"),"password",request.get("password"))))).andExpect(status().isOk());
  legal(true);assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document",Integer.class));
  assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=?",Integer.class,user));
 }

 @Test void normalExecutionCannotUseFixturesLeftInTheSameDatabase()throws Exception{
  var testing=legal(true);var normal=legal(false);var mvc=mvc(normal);
  assertTrue(normal.current().isEmpty());
  mvc.perform(get("/api/service/legal")).andExpect(jsonPath("$.registrationReady").value(false));
  mvc.perform(get("/api/service/legal/terms").param("version",TestLegalDocuments.VERSION)).andExpect(status().isNotFound());
  mvc.perform(get("/api/service/legal/terms")).andExpect(status().isNotFound());
  mvc.perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(registration(testing)))).andExpect(status().isServiceUnavailable());
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM `user`",Integer.class));
 }

 @Test void requiredChecksAndOptionalConsentStillApply()throws Exception{
  var legal=legal(true);var mvc=mvc(legal);var request=registration(legal);
  request.put("consents",List.of());reject(mvc,request);
  request=registration(legal);request.put("ageConfirmed",false);reject(mvc,request);
  request=registration(legal);request.put("birthDate","2000-01-01");reject(mvc,request);
  request=registration(legal);request.put("birthDate","2020-01-01");request.put("consents",decisions(legal,true));reject(mvc,request);
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM `user`",Integer.class));
 }
 void reject(MockMvc mvc,Map<String,Object> request)throws Exception{mvc.perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(request))).andExpect(status().isBadRequest());}

 @Test void realPoliciesTakePrecedenceAndTestConsentDoesNotCountForThem()throws Exception{
  var legal=legal(true);var old=registration(legal);
  var created=mvc(legal).perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(old))).andExpect(status().isOk()).andReturn();
  String user=mapper.readTree(created.getResponse().getContentAsString()).path("user").path("id").asText();
  for(String type:List.of("terms","privacy"))jdbc.update("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,'운영 문서','운영 본문','2000-01-01 00:00:00',TRUE,TRUE,FALSE,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",UUID.randomUUID().toString(),type,"real-v1");
  assertEquals(2,legal.current().stream().filter(d->Boolean.TRUE.equals(d.get("published"))).count());
  assertThrows(ResponseStatusException.class,()->LegalService.requirePostingConsent(jdbc,user));
  legal.accept(user,legal.current().stream().map(d->new kr.jeongchongmu.legal.dto.ConsentDecision((String)d.get("id"),Boolean.TRUE.equals(d.get("required")))).toList());
  assertDoesNotThrow(()->LegalService.requirePostingConsent(jdbc,user));
  reject(mvc(legal),old);
  mvc(legal).perform(post("/api/auth/register").contentType("application/json").content(mapper.writeValueAsString(registration(legal)))).andExpect(status().isOk());
 }

 @Test void testDocumentsCannotBePublishedOrPassReleaseReadiness(){
  var legal=legal(true);var mail=mock(AuthEmailSender.class);var push=mock(NotificationPush.class);
  var checks=(Map<?,?>)new ReleaseReadiness(legal,mail,push,"").check().get("checks");
  assertEquals(false,checks.get("termsPublished"));assertEquals(false,checks.get("privacyPublished"));
  var admin=new ReleaseAdminService(jdbc,mock(ServiceAccess.class),mapper,push);
  var request=new LegalDocumentRequest("terms","real-v1","정식 제목","정식 본문","2026-01-01T00:00:00Z",true,false,true);
  String id=(String)legal.current().stream().filter(d->"terms".equals(d.get("type"))).findFirst().orElseThrow().get("id");
  assertThrows(ResponseStatusException.class,()->admin.document("admin",id,request));
  assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE published=TRUE",Integer.class));
 }
}
