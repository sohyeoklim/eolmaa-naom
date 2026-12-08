package kr.jeongchongmu.legal.repository;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

public class PrivacyDraftCleanupMigrationTest {
 @Test void cleansEditableDraftsAndPreservesPublishedScheduledAndCustomContent() throws Exception {
  var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  var jdbc=new JdbcTemplate(ds);
  jdbc.execute("CREATE ALIAS UTC_TIMESTAMP FOR 'kr.jeongchongmu.legal.repository.PrivacyDraftCleanupMigrationTest.utcTimestamp'");
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V16__account_support_and_release.sql")).split(";")[0]);
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V30__remove_profile_images.sql")));
  String original=jdbc.queryForObject("SELECT body FROM legal_document WHERE version='2026-12-04.1'",String.class);
  String candidate="88888888-8888-4888-8888-888888888884";
  insert(jdbc,"published","privacy","published",original,true,null);
  insert(jdbc,"scheduled","privacy","scheduled",original,false,Timestamp.from(Instant.parse("2099-01-01T00:00:00Z")));
  insert(jdbc,"terms","terms","terms",original,false,null);
  insert(jdbc,"custom","privacy","custom",original+"\n운영자가 추가한 안내",false,null);
  insert(jdbc,"unrelated","privacy","unrelated","운영자가 작성한 별도 문서",false,null);
  jdbc.execute("CREATE TABLE user_consent(user_id VARCHAR(36),document_id CHAR(36) REFERENCES legal_document(id))");
  jdbc.update("INSERT INTO user_consent VALUES ('member','published')");

  var flyway=Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql")
      .baselineOnMigrate(true).baselineVersion("33").target("34").load();
  assertEquals(1,flyway.migrate().migrationsExecuted);
  String expected=Files.readString(Path.of("../docs/legal/archive/PRIVACY-2026-12-04.1.md")).trim();
  assertEquals(expected,body(jdbc,candidate));
  assertEquals(expected+"\n운영자가 추가한 안내",body(jdbc,"custom"));
  for(String id:new String[]{"published","scheduled","terms"})assertEquals(original,body(jdbc,id));
  assertEquals("운영자가 작성한 별도 문서",body(jdbc,"unrelated"));
  assertEquals("published",jdbc.queryForObject("SELECT document_id FROM user_consent",String.class));
  assertFalse(jdbc.queryForObject("SELECT published FROM legal_document WHERE id=?",Boolean.class,candidate));
  assertNull(jdbc.queryForObject("SELECT effective_at FROM legal_document WHERE id=?",Timestamp.class,candidate));
  assertEquals(0,flyway.migrate().migrationsExecuted);
 }
 private static String body(JdbcTemplate jdbc,String id){return jdbc.queryForObject("SELECT body FROM legal_document WHERE id=?",String.class,id);}
 private static void insert(JdbcTemplate jdbc,String id,String type,String version,String body,boolean published,Timestamp effective){
  jdbc.update("INSERT INTO legal_document VALUES (?,?,?,?,?,?,?,FALSE,FALSE,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",id,type,version,"문서",body,effective,published);
 }
 public static Timestamp utcTimestamp(int precision){return Timestamp.from(Instant.now());}
}
