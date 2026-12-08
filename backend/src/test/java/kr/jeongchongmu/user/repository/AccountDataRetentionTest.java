package kr.jeongchongmu.user.repository;

import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;

class AccountDataRetentionTest {
    JdbcTemplate jdbc;AccountDataRepository accounts;final ObjectMapper mapper=new ObjectMapper();
    @BeforeEach void setup(){
        jdbc=new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa",""));
        jdbc.execute("CREATE TABLE account_data_head(user_id CHAR(36) PRIMARY KEY,revision BIGINT)");
        jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),revision BIGINT,payload LONGTEXT,created_at DATETIME,PRIMARY KEY(user_id,revision))");
        jdbc.update("INSERT INTO account_data_head VALUES ('owner',0)");accounts=new AccountDataRepository(jdbc,mapper,event->{});
    }
    String document(boolean include){return mapper.writeValueAsString(Map.of("friends",List.of(Map.of("name","개인 친구")),"events",include?List.of(Map.of("id","removed","name","삭제 대상"),Map.of("id","kept","amount",12000)):List.of(Map.of("id","kept","amount",12000))));}
    @Test void removesDeletedEventFromEveryOldRevisionWhileKeepingAmountsAndOtherHistory(){
        accounts.save("owner",1,document(true));accounts.save("owner",2,document(true));accounts.save("owner",3,document(false));
        assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM account_data",Integer.class));
        for(String payload:jdbc.queryForList("SELECT payload FROM account_data",String.class)){
            var data=mapper.readTree(payload);assertEquals(1,data.path("events").size());assertEquals(12000,data.path("events").get(0).path("amount").asInt());assertEquals("개인 친구",data.path("friends").get(0).path("name").asText());
        }
        assertEquals(3L,jdbc.queryForObject("SELECT revision FROM account_data_head",Long.class));
    }
    @Test void preservesPriorAmountsWhenTheEventStillExists(){
        accounts.save("owner",1,document(true));accounts.save("owner",2,document(true).replace("12000","15000"));
        assertEquals(12000,mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_data WHERE revision=1",String.class)).path("events").get(1).path("amount").asInt());
    }
}
