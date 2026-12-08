package kr.jeongchongmu.ledger.repository;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class LedgerGoalMigrationTest {
    @Test void v35AddsOnlyEmptyGoalTablesAndEnforcesLimitsWithoutAlteringAccountRecords() {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");var jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY)");jdbc.update("INSERT INTO `user` VALUES ('alice')");
        jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),payload LONGTEXT)");jdbc.update("INSERT INTO account_data VALUES ('alice','original ledger')");
        var before=jdbc.queryForList("SELECT * FROM account_data");
        var flyway=Flyway.configure().dataSource(ds).locations("classpath:db/migration/mysql").baselineOnMigrate(true).baselineVersion("34").target("35").load();
        assertEquals(1,flyway.migrate().migrationsExecuted);assertEquals(0,flyway.migrate().migrationsExecuted);assertEquals(before,jdbc.queryForList("SELECT * FROM account_data"));
        for(String table:new String[]{"ledger_goal_setting","ledger_month_goal","ledger_goal_notice"})assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM "+table,Integer.class));
        jdbc.update("INSERT INTO ledger_month_goal VALUES ('alice','2026-12',100,1,0)");
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,()->jdbc.update("UPDATE ledger_month_goal SET amount=0"));
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,()->jdbc.update("UPDATE ledger_month_goal SET notified_level=90"));
        assertEquals(100L,jdbc.queryForObject("SELECT amount FROM ledger_month_goal",Long.class));
    }
}
