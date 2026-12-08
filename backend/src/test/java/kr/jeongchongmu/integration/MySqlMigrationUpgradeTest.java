package kr.jeongchongmu.integration;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

/** Requires a separate, empty, disposable schema; never cleans or targets an application database. */
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_UPGRADE_DB_URL",matches="jdbc:mysql:.*")
class MySqlMigrationUpgradeTest {
    @Test void upgradesV25WithoutChangingAccountVersionsSharedMembersOrFinancialRecords() {
        String url=System.getenv("JEONGCHONGMU_TEST_UPGRADE_DB_URL");
        var address=URI.create(url.substring("jdbc:".length()));
        assertTrue(Set.of("127.0.0.1","localhost").contains(address.getHost()),"Use a local disposable MySQL only");
        assertEquals("/predeploy_upgrade_validation",address.getPath());
        var ds=new DriverManagerDataSource(url,System.getenv("JEONGCHONGMU_TEST_DB_USERNAME"),System.getenv("JEONGCHONGMU_TEST_DB_PASSWORD"));
        var jdbc=new JdbcTemplate(ds);
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()",Integer.class),"The upgrade fixture must start in an empty, dedicated schema");
        String[] locations={"classpath:db/migration/mysql","classpath:kr/jeongchongmu/global/config/migration"};
        var old=Flyway.configure().dataSource(ds).locations(locations).target("25").load();
        old.migrate();assertEquals("25",old.info().current().getVersion().toString());

        String owner=UUID.randomUUID().toString(),member=UUID.randomUUID().toString(),group=UUID.randomUUID().toString();
        for(String user:List.of(owner,member))jdbc.update("INSERT INTO `user`(id,full_name,nickname,created_at,updated_at) VALUES (?,'가상 회원','가상 회원',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))",user);
        jdbc.update("INSERT INTO local_account(user_id,email,password_hash,created_at) VALUES (?,'upgrade@example.test','fictitious-hash',UTC_TIMESTAMP(6))",owner);
        jdbc.update("INSERT INTO auth_session(token_hash,user_id,expires_at,created_at) VALUES (?,?,UTC_TIMESTAMP(6)+INTERVAL 1 DAY,UTC_TIMESTAMP(6))","a".repeat(64),owner);
        String payload="""
            {"events":[{"id":"trip","name":"가상 여행","people":[{"id":"owner","name":"총무"},{"id":"member","name":"친구"}],"expenses":[{"id":"meal","amount":60000,"payerId":"owner"}],"payments":[{"from":"member","to":"owner","amount":10000}]}]}
            """;
        jdbc.update("INSERT INTO account_data_head(user_id,revision) VALUES (?,2)",owner);
        for(int revision=1;revision<=2;revision++)jdbc.update("INSERT INTO account_data(user_id,revision,payload,created_at) VALUES (?,?,?,UTC_TIMESTAMP(6))",owner,revision,payload);
        jdbc.update("INSERT INTO shared_group(id,owner_user_id,event_id,owner_member_id,created_at) VALUES (?,?,'trip','owner',UTC_TIMESTAMP(6))",group,owner);
        jdbc.update("INSERT INTO shared_group_member(group_id,user_id,member_id,joined_at) VALUES (?,?,'member',UTC_TIMESTAMP(6))",group,member);
        jdbc.update("INSERT INTO account_backup_head(user_id,revision) VALUES (?,1)",owner);
        jdbc.update("INSERT INTO account_backup(user_id,revision,payload,created_at,account_scoped) VALUES (?,1,'retired fixture',UTC_TIMESTAMP(6),TRUE)",owner);
        Map<String,String> queries=new LinkedHashMap<>();
        queries.put("users","SELECT * FROM `user` ORDER BY id");
        queries.put("credentials","SELECT * FROM local_account ORDER BY user_id");
        queries.put("sessions","SELECT * FROM auth_session ORDER BY token_hash");
        queries.put("versions","SELECT * FROM account_data ORDER BY user_id,revision");
        queries.put("heads","SELECT * FROM account_data_head ORDER BY user_id");
        queries.put("groups","SELECT * FROM shared_group ORDER BY id");
        queries.put("members","SELECT * FROM shared_group_member ORDER BY group_id,user_id");
        var before=new LinkedHashMap<String,List<Map<String,Object>>>();
        queries.forEach((name,sql)->before.put(name,jdbc.queryForList(sql)));

        var current=Flyway.configure().dataSource(ds).locations(locations).load();
        assertEquals(14,current.migrate().migrationsExecuted);
        assertEquals("39",current.info().current().getVersion().toString());
        queries.forEach((name,sql)->assertEquals(before.get(name),jdbc.queryForList(sql),name));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('account_backup','account_backup_head')",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM personal_ledger_entry",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM expense_category",Integer.class));
        assertEquals(0,current.migrate().migrationsExecuted,"A restart must not repeat applied migrations");
    }
}
