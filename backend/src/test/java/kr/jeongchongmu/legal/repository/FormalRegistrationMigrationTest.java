package kr.jeongchongmu.legal.repository;

import java.nio.file.*;
import java.sql.*;
import java.util.*;
import kr.jeongchongmu.global.config.migration.V36__formal_registration_documents;
import kr.jeongchongmu.legal.service.*;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class FormalRegistrationMigrationTest {
    DriverManagerDataSource ds;JdbcTemplate jdbc;final ObjectMapper mapper=new ObjectMapper();
    @BeforeEach void setup()throws Exception {
        ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY)");
        for(String statement:Files.readString(Path.of("src/main/resources/db/migration/mysql/V16__account_support_and_release.sql")).split(";"))if(!statement.isBlank())jdbc.execute(statement);
    }
    void migrate()throws Exception {
        try(var connection=ds.getConnection()){var context=mock(Context.class);when(context.getConnection()).thenReturn(connection);new V36__formal_registration_documents().migrate(context);}
    }
    @Test void flywayDiscoversVersion36AndValidatesItsPackagedResourceOnRestart(){
        var flyway=Flyway.configure().dataSource(ds).locations("classpath:kr/jeongchongmu/global/config/migration").baselineOnMigrate(true).baselineVersion("35").target("36").load();
        assertEquals(1,flyway.migrate().migrationsExecuted);assertEquals("36",flyway.info().current().getVersion().toString());
        assertTrue(flyway.validateWithResult().validationSuccessful);assertEquals(0,flyway.migrate().migrationsExecuted);
    }
    @Test void flywayAppliesDraftRetentionAndPublicationInOrderAndRestartIsStable()throws Exception {
        for(String sql:Files.readString(Path.of("src/main/resources/db/migration/mysql/V24__account_settlement_archive.sql")).split(";"))if(!sql.isBlank())jdbc.execute(sql);
        jdbc.update("INSERT INTO `user` VALUES ('member')");
        jdbc.update("INSERT INTO moderation_report(id,user_id,group_id,reason,detail,status,idempotency_key,created_at,updated_at) VALUES ('report','member','group','other','내용','resolved','request','2025-01-01','2025-02-01')");
        var flyway=Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql","classpath:kr/jeongchongmu/global/config/migration").baselineOnMigrate(true).baselineVersion("35").target("38").load();
        assertEquals(3,flyway.migrate().migrationsExecuted);assertEquals("38",flyway.info().current().getVersion().toString());
        assertEquals("2025-02-01T00:00",jdbc.queryForObject("SELECT resolved_at FROM moderation_report",Timestamp.class).toLocalDateTime().toString());
        var legal=new LegalService(jdbc,mapper);assertEquals(2,legal.current().size());assertTrue(legal.current().stream().allMatch(d->"2026-12-08.1".equals(d.get("version"))));
        assertTrue(flyway.validateWithResult().validationSuccessful);assertEquals(0,flyway.migrate().migrationsExecuted);
    }
    @Test void createsFormalContentAndConfirmedDateWithoutPublishingOrCertifyingIncompleteOperations()throws Exception {
        migrate();var resource=mapper.readTree(Files.readString(Path.of("src/main/resources/legal/registration-2026-12-08.json")));
        for(var document:resource.path("documents")){
            var row=jdbc.queryForMap("SELECT * FROM legal_document WHERE id=?",document.path("id").asText());
            assertFalse((Boolean)row.get("published"));assertTrue((Boolean)row.get("consent_required"));assertTrue((Boolean)row.get("reconfirm"));
            assertEquals("2026-12-07T15:00",((Timestamp)row.get("effective_at")).toLocalDateTime().toString());
            String file=document.path("type").asText().equals("terms")?"TERMS.md":"PRIVACY.md";
            assertEquals(Files.readString(Path.of("../docs/legal/archive",file.replace(".md","-2026-12-08-draft.md"))).trim(),row.get("body"));
        }
        String privacy=jdbc.queryForObject("SELECT body FROM legal_document WHERE document_type='privacy'",String.class);
        for(String fact:List.of("일본","도쿄","Gmail","650 Industries","FCM","APNs","1년","30일"))assertTrue(privacy.contains(fact),fact);
        assertTrue(privacy.contains("{{retentionImplementationConfirmed}}"));
        var operator=mapper.readTree(jdbc.queryForObject("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class));
        assertFalse(operator.path("legalReviewed").asBoolean());assertTrue(operator.path("processors").asText().contains("Expo"));
        assertNotNull(new V36__formal_registration_documents().getChecksum());
    }
    @Test void brandingRevisionKeepsPublishedOriginalsAndConsentsWithoutRequiringAcceptanceAgain()throws Exception {
        migrate();
        try(var connection=ds.getConnection()){
            var context=mock(Context.class);when(context.getConnection()).thenReturn(connection);
            new kr.jeongchongmu.global.config.migration.V38__publish_registration_policy().migrate(context);
            jdbc.update("INSERT INTO `user` VALUES ('member')");
            String original=jdbc.queryForObject("SELECT id FROM legal_document WHERE document_type='terms' AND published=TRUE",String.class);
            String originalBody=jdbc.queryForObject("SELECT body FROM legal_document WHERE id=?",String.class,original);
            jdbc.update("INSERT INTO user_consent(user_id,document_id,accepted_at) VALUES ('member',?,CURRENT_TIMESTAMP)",original);
            var migration=new kr.jeongchongmu.global.config.migration.V39__rename_service_brand();migration.migrate(context);migration.migrate(context);
            jdbc.update("UPDATE legal_document SET effective_at='2026-12-07 15:00:00',created_at='2026-12-07 15:00:00' WHERE published=TRUE");
            var legal=new LegalService(jdbc,mapper);assertEquals(2,legal.current().size());
            for(var document:legal.current()){
                assertEquals("2026-12-08.2",document.get("version"));assertEquals(false,document.get("reconfirm"));
                assertFalse(document.get("body").toString().contains("정총무"));assertTrue(document.get("title").toString().startsWith("얼마 나옴"));
                String file="terms".equals(document.get("type"))?"TERMS.md":"PRIVACY.md";
                assertEquals(Files.readString(Path.of("../docs/legal",file)).trim(),document.get("body"));
            }
            assertEquals(originalBody,jdbc.queryForObject("SELECT body FROM legal_document WHERE id=? AND published=TRUE",String.class,original));
            assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent",Integer.class));assertEquals(4,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE published=TRUE",Integer.class));
            assertDoesNotThrow(()->LegalService.requirePostingConsent(jdbc,"member"));
            assertEquals("jeongchongmu00@gmail.com",legal.operator().path("contactEmail").asText());assertFalse(legal.operator().path("processors").asText().contains("정총무"));
        }
    }
    @Test void preservesPublishedDocumentsConsentHistoryAndNonemptyOperatorEditsAcrossRepeatedRuns()throws Exception {
        jdbc.update("INSERT INTO `user` VALUES ('member')");
        jdbc.update("INSERT INTO legal_document VALUES ('old','terms','old-version','기존 약관','기존 본문',CURRENT_TIMESTAMP,TRUE,TRUE,FALSE,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)");
        jdbc.update("INSERT INTO user_consent(user_id,document_id,accepted_at) VALUES ('member','old',CURRENT_TIMESTAMP)");
        var settings=new LinkedHashMap<String,Object>(Map.of("name","기존 운영자","legalReviewed",true,"processors","직접 확정한 위탁 현황"));
        jdbc.update("INSERT INTO service_configuration VALUES ('operator',?,CURRENT_TIMESTAMP)",mapper.writeValueAsString(settings));
        migrate();
        var operator=mapper.readTree(jdbc.queryForObject("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class));
        assertEquals("기존 운영자",operator.path("name").asText());assertEquals("직접 확정한 위탁 현황",operator.path("processors").asText());assertFalse(operator.path("legalReviewed").asBoolean());
        jdbc.update("UPDATE legal_document SET body='운영자 수정 본문' WHERE document_type='privacy'");migrate();
        assertEquals("운영자 수정 본문",jdbc.queryForObject("SELECT body FROM legal_document WHERE document_type='privacy'",String.class));
        assertEquals("기존 본문",jdbc.queryForObject("SELECT body FROM legal_document WHERE id='old' AND published=TRUE",String.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM user_consent",Integer.class));assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document",Integer.class));
    }
    @Test void formalModeDisablesLegacyTestSignupButAllowsReadingRealBodiesBeforePublication()throws Exception {
        var testing=new TestLegalDocuments(jdbc,true);testing.initialize();migrate();
        var legal=new LegalService(jdbc,mapper,testing);
        assertTrue(legal.current().isEmpty());assertEquals(2,legal.registrationDocuments().size());
        assertTrue(legal.registrationDocuments().stream().noneMatch(d->Boolean.TRUE.equals(d.get("testDocument"))));
        assertTrue(legal.document("privacy",null).get("body").toString().contains("Gmail"));
        assertThrows(ResponseStatusException.class,()->legal.document("privacy",TestLegalDocuments.VERSION));
        assertThrows(ResponseStatusException.class,()->legal.validateRegistration(List.of(),false,true));
        // Simulate two genuinely reviewed/published documents in this isolated database only.
        jdbc.update("UPDATE legal_document SET body='검토된 정식 본문',published=TRUE WHERE version='2026-12-08'");
        assertEquals(2,legal.current().size());assertTrue(legal.current().stream().noneMatch(d->Boolean.TRUE.equals(d.get("testDocument"))));
        var decisions=legal.current().stream().map(d->new kr.jeongchongmu.legal.dto.ConsentDecision((String)d.get("id"),true)).toList();
        assertEquals(2,legal.validateRegistration(decisions,false,true).size());
        assertThrows(ResponseStatusException.class,()->legal.validateRegistration(List.of(),false,true));
    }
}
