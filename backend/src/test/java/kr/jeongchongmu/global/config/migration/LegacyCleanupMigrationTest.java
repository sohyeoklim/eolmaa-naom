package kr.jeongchongmu.global.config.migration;

import java.sql.Connection;
import java.util.*;
import kr.jeongchongmu.global.util.DatabaseTables;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.migration.Context;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class LegacyCleanupMigrationTest {
 private static final List<String> RETIRED=List.of("expense_share","expense_item","transfer","expense","settlement_snapshot","event_member","event_participant","event","friend_group_member","friend_group","friend","account_backup","account_backup_head","backup_history");
 DriverManagerDataSource dataSource;
 JdbcTemplate jdbc;
 @BeforeEach void setup(){
  dataSource=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
  jdbc=new JdbcTemplate(dataSource);
 }
 void migrate()throws Exception{
  try(Connection connection=dataSource.getConnection()){
   Context context=mock(Context.class);when(context.getConnection()).thenReturn(connection);
   new V29__remove_unused_legacy_tables().migrate(context);
  }
 }
 boolean exists(String name)throws Exception{try(var connection=dataSource.getConnection()){return DatabaseTables.find(connection,name)!=null;}}
 @Test void emptyRetiredTablesAreDroppedInForeignKeyOrderAndCurrentDataIsUntouched()throws Exception{
  for(String table:RETIRED)jdbc.execute("CREATE TABLE `"+table+"`(id INT PRIMARY KEY)");
  jdbc.execute("ALTER TABLE expense_item ADD expense_id INT REFERENCES expense(id)");
  jdbc.execute("ALTER TABLE expense_share ADD item_id INT REFERENCES expense_item(id)");
  jdbc.execute("ALTER TABLE expense ADD participant_id INT REFERENCES event_participant(id)");
  jdbc.execute("ALTER TABLE event_participant ADD event_id INT REFERENCES event(id)");
  jdbc.execute("CREATE TABLE account_data(user_id VARCHAR(36),payload LONGTEXT)");
  jdbc.update("INSERT INTO account_data VALUES ('active','unchanged ledger')");
  // A similarly named table must not be confused with an underscore wildcard match.
  jdbc.execute("CREATE TABLE accountXbackup(id INT)");
  migrate();migrate();
  for(String table:RETIRED)assertFalse(exists(table),table);
  assertEquals("unchanged ledger",jdbc.queryForObject("SELECT payload FROM account_data",String.class));
  assertTrue(exists("accountXbackup"));
 }
 @Test void historicalRowsAndTheirForeignKeyParentsArePreserved()throws Exception{
  jdbc.execute("CREATE TABLE event(id INT PRIMARY KEY)");
  jdbc.execute("CREATE TABLE expense(id INT PRIMARY KEY,event_id INT REFERENCES event(id),amount INT)");
  jdbc.execute("CREATE TABLE account_backup(id INT PRIMARY KEY,payload LONGTEXT)");
  jdbc.update("INSERT INTO event VALUES (1)");jdbc.update("INSERT INTO expense VALUES (1,1,125000)");
  jdbc.update("INSERT INTO account_backup VALUES (1,'historical backup')");
  migrate();
  assertEquals(125000,jdbc.queryForObject("SELECT amount FROM expense",Integer.class));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM event",Integer.class));
  assertEquals("historical backup",jdbc.queryForObject("SELECT payload FROM account_backup",String.class));
 }
 @Test void evenEmptyTablesAreRetainedWhenAnotherTableReferencesThem()throws Exception{
  jdbc.execute("CREATE TABLE friend(id INT PRIMARY KEY)");
  jdbc.execute("CREATE TABLE external_reference(id INT PRIMARY KEY,friend_id INT REFERENCES friend(id))");
  migrate();assertTrue(exists("friend"));assertTrue(exists("external_reference"));
 }
 @Test void onlyRetiredOperatorFieldsAreRemoved()throws Exception{
  jdbc.execute("CREATE TABLE service_configuration(config_key VARCHAR(50) PRIMARY KEY,payload LONGTEXT)");
  jdbc.update("INSERT INTO service_configuration VALUES ('operator',?)","{\"name\":\"operator\",\"minimumAge\":14,\"legalReviewed\":false,\"retentionDetails\":\"undecided\",\"deletionMode\":\"immediate\",\"deletionPolicyReviewed\":true,\"deletionPolicyVersion\":\"old\"}");
  jdbc.update("INSERT INTO service_configuration VALUES ('moderation','{\"deletionMode\":\"unrelated\"}')");
  migrate();migrate();
  var mapper=new ObjectMapper();
  assertEquals(mapper.readTree("{\"name\":\"operator\",\"minimumAge\":14,\"legalReviewed\":false,\"retentionDetails\":\"undecided\"}"),mapper.readTree(jdbc.queryForObject("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class)));
  assertEquals("{\"deletionMode\":\"unrelated\"}",jdbc.queryForObject("SELECT payload FROM service_configuration WHERE config_key='moderation'",String.class));
 }
 @Test void flywayDiscoversAndAppliesVersion29FromConfiguredJavaPackage()throws Exception{
  jdbc.execute("CREATE TABLE backup_history(id INT PRIMARY KEY)");
  jdbc.execute("CREATE TABLE active_record(id INT PRIMARY KEY)");jdbc.update("INSERT INTO active_record VALUES (7)");
  var flyway=Flyway.configure().dataSource(dataSource).locations("classpath:kr/jeongchongmu/global/config/migration").baselineOnMigrate(true).baselineVersion("28").target("29").load();
  assertEquals(1,flyway.migrate().migrationsExecuted);
  assertEquals("29",flyway.info().current().getVersion().toString());
  assertFalse(exists("backup_history"));assertEquals(7,jdbc.queryForObject("SELECT id FROM active_record",Integer.class));
  assertEquals(0,flyway.migrate().migrationsExecuted);
 }
}
