package kr.jeongchongmu.user.repository;

import java.nio.file.*;
import java.util.UUID;
import kr.jeongchongmu.global.util.DatabaseTables;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

public class ProfileImageRemovalMigrationTest {
 @ParameterizedTest @ValueSource(booleans={false,true})
 void flywayRemovesProfileStorageAndPreservesSupportAndConsentHistory(boolean hasOldPhotos)throws Exception{
  var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  var jdbc=new JdbcTemplate(ds);
  jdbc.execute("CREATE ALIAS UTC_TIMESTAMP FOR 'kr.jeongchongmu.user.repository.ProfileImageRemovalMigrationTest.utcTimestamp'");
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V16__account_support_and_release.sql")).split(";")[0]);
  jdbc.execute("CREATE TABLE user_profile_image(user_id VARCHAR(36) PRIMARY KEY,image_data MEDIUMBLOB)");
  if(hasOldPhotos)jdbc.update("INSERT INTO user_profile_image VALUES ('member',X'0102')");
  jdbc.execute("CREATE TABLE support_attachment(id VARCHAR(36) PRIMARY KEY,image_data MEDIUMBLOB)");
  jdbc.update("INSERT INTO support_attachment VALUES ('ticket',X'0304')");
  jdbc.execute("CREATE TABLE account_data(user_id VARCHAR(36),payload LONGTEXT)");jdbc.update("INSERT INTO account_data VALUES ('member','unchanged ledger')");
  jdbc.update("INSERT INTO legal_document VALUES ('old','privacy','published-old','privacy','old published policy',CURRENT_TIMESTAMP,TRUE,TRUE,TRUE,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)");
  jdbc.execute("CREATE TABLE user_consent(user_id VARCHAR(36),document_id CHAR(36) REFERENCES legal_document(id))");jdbc.update("INSERT INTO user_consent VALUES ('member','old')");
  var flyway=Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql").baselineOnMigrate(true).baselineVersion("29").target("30").load();
  assertEquals(1,flyway.migrate().migrationsExecuted);
  try(var connection=ds.getConnection()){assertNull(DatabaseTables.find(connection,"user_profile_image"));}
  assertArrayEquals(new byte[]{3,4},jdbc.queryForObject("SELECT image_data FROM support_attachment",byte[].class));
  assertEquals("unchanged ledger",jdbc.queryForObject("SELECT payload FROM account_data",String.class));
  assertEquals("old published policy",jdbc.queryForObject("SELECT body FROM legal_document WHERE id='old' AND published=TRUE",String.class));
  assertEquals("old",jdbc.queryForObject("SELECT document_id FROM user_consent",String.class));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE version='2026-12-04.1' AND published=FALSE AND effective_at IS NULL",Integer.class));
  jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/mysql/V34__remove_retired_expense_placeholder.sql")));
  assertEquals(Files.readString(Path.of("../docs/legal/archive/PRIVACY-2026-12-04.1.md")).trim(),jdbc.queryForObject("SELECT body FROM legal_document WHERE version='2026-12-04.1'",String.class));
  assertEquals(0,flyway.migrate().migrationsExecuted);
 }
 public static java.sql.Timestamp utcTimestamp(int precision){return java.sql.Timestamp.from(java.time.Instant.now());}
}
