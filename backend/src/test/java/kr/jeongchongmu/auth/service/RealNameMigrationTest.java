package kr.jeongchongmu.auth.service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class RealNameMigrationTest {
    @Test void usesKnownRealNamesAndPreservesUnknownNamesAndDeletedMembers() throws Exception {
        var jdbc = new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=MySQL;DB_CLOSE_DELAY=-1;NON_KEYWORDS=USER", "sa", ""));
        jdbc.execute("CREATE TABLE `user`(id VARCHAR(20) PRIMARY KEY,full_name VARCHAR(50),nickname VARCHAR(50),updated_at TIMESTAMP,deleted_at TIMESTAMP)");
        jdbc.update("INSERT INTO `user`(id,full_name,nickname) VALUES ('known',' 홍길동 ','별명'),('legacy',NULL,'기존 표시'),('empty','  ','기존 표시')");
        jdbc.update("INSERT INTO `user`(id,full_name,nickname,deleted_at) VALUES ('deleted','이전 성명','탈퇴한 회원',CURRENT_TIMESTAMP)");
        String sql = Files.readString(Path.of("src/main/resources/db/migration/mysql/V25__real_name_display.sql"))
            .replaceAll("(?m)--.*$", "").replace("UTC_TIMESTAMP(6)", "CURRENT_TIMESTAMP");
        jdbc.execute(sql);
        assertEquals("홍길동", jdbc.queryForObject("SELECT nickname FROM `user` WHERE id='known'", String.class));
        for (String id : new String[]{"legacy", "empty"})
            assertEquals("기존 표시", jdbc.queryForObject("SELECT nickname FROM `user` WHERE id=?", String.class, id));
        assertNull(jdbc.queryForObject("SELECT full_name FROM `user` WHERE id='legacy'", String.class));
        assertEquals("탈퇴한 회원", jdbc.queryForObject("SELECT nickname FROM `user` WHERE id='deleted'", String.class));
    }
}
