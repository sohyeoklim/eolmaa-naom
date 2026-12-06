package kr.jeongchongmu.user.repository;

import java.util.UUID;
import kr.jeongchongmu.global.util.DatabaseTables;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class RetiredAccountBackupMigrationTest {
 @ParameterizedTest @ValueSource(strings={"absent","empty","populated","head-only","backup-only"})
 void version31RemovesRetiredBackupsAndPreservesAllCurrentLedgerVersions(String state)throws Exception{
  var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  var jdbc=new JdbcTemplate(ds);
  jdbc.execute("CREATE TABLE `user`(id VARCHAR(36) PRIMARY KEY)");jdbc.update("INSERT INTO `user` VALUES ('member')");
  jdbc.execute("CREATE TABLE account_data_head(user_id VARCHAR(36) PRIMARY KEY REFERENCES `user`(id),revision BIGINT)");
  jdbc.execute("CREATE TABLE account_data(user_id VARCHAR(36) REFERENCES `user`(id),revision BIGINT,payload LONGTEXT,PRIMARY KEY(user_id,revision))");
  jdbc.update("INSERT INTO account_data_head VALUES ('member',2)");
  jdbc.update("INSERT INTO account_data VALUES ('member',1,'first current ledger'),('member',2,'latest current ledger')");
  jdbc.execute("CREATE TABLE shared_group(id VARCHAR(36) PRIMARY KEY,owner_user_id VARCHAR(36) REFERENCES `user`(id),payload LONGTEXT)");
  jdbc.update("INSERT INTO shared_group VALUES ('shared','member','unchanged shared ledger')");
  if(!state.equals("absent")&&!state.equals("head-only")){
   jdbc.execute("CREATE TABLE account_backup(user_id VARCHAR(36) REFERENCES `user`(id),revision BIGINT,payload LONGTEXT,PRIMARY KEY(user_id,revision))");
   if(!state.equals("empty"))jdbc.update("INSERT INTO account_backup VALUES ('member',7,'retired manual copy')");
  }
  if(!state.equals("absent")&&!state.equals("backup-only")){
   jdbc.execute("CREATE TABLE account_backup_head(user_id VARCHAR(36) PRIMARY KEY REFERENCES `user`(id),revision BIGINT)");
   if(!state.equals("empty"))jdbc.update("INSERT INTO account_backup_head VALUES ('member',7)");
  }
  var before=jdbc.queryForList("SELECT * FROM account_data ORDER BY revision");
  // V29 may already have completed while retaining these tables; a new version must remove them.
  var flyway=Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql")
   .baselineOnMigrate(true).baselineVersion("30").target("31").load();
  assertEquals(1,flyway.migrate().migrationsExecuted);assertEquals("31",flyway.info().current().getVersion().toString());
  try(var connection=ds.getConnection()){
   assertNull(DatabaseTables.find(connection,"account_backup"));assertNull(DatabaseTables.find(connection,"account_backup_head"));
  }
  assertEquals(before,jdbc.queryForList("SELECT * FROM account_data ORDER BY revision"));
  assertEquals(2L,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id='member'",Long.class));
  assertEquals("unchanged shared ledger",jdbc.queryForObject("SELECT payload FROM shared_group",String.class));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM `user`",Integer.class));
  assertEquals(0,flyway.migrate().migrationsExecuted);
 }
}
