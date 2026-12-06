package kr.jeongchongmu.ledger.repository;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class LedgerMigrationTest {
    @Test void migrationAddsPrivateStorageWithoutChangingExistingGroupOrAccountRecords() {
        var ds = new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
        var jdbc = new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY)");
        jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),revision BIGINT,payload LONGTEXT)");
        jdbc.execute("CREATE TABLE shared_group(id CHAR(36) PRIMARY KEY,owner_user_id CHAR(36),event_id VARCHAR(64))");
        jdbc.update("INSERT INTO `user` VALUES ('owner')");
        jdbc.update("INSERT INTO account_data VALUES ('owner',1,'unchanged group ledger')");
        jdbc.update("INSERT INTO shared_group VALUES ('group','owner','event')");
        var accounts = jdbc.queryForList("SELECT * FROM account_data");
        var groups = jdbc.queryForList("SELECT * FROM shared_group");
        var flyway = Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql").baselineOnMigrate(true).baselineVersion("31").target("32").load();
        assertEquals(1,flyway.migrate().migrationsExecuted);
        assertEquals(accounts,jdbc.queryForList("SELECT * FROM account_data"));
        assertEquals(groups,jdbc.queryForList("SELECT * FROM shared_group"));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry",Integer.class));
        assertEquals(0,flyway.migrate().migrationsExecuted);
    }
}
