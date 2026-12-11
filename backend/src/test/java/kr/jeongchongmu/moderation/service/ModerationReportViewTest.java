package kr.jeongchongmu.moderation.service;

import java.util.*;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ModerationReportViewTest {
    JdbcTemplate jdbc;ModerationService service;final ObjectMapper mapper=new ObjectMapper();
    @BeforeEach void setup(){
        jdbc=new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa",""));
        jdbc.execute("CREATE TABLE moderation_report(id VARCHAR(40),user_id VARCHAR(40),reason VARCHAR(30),status VARCHAR(30),resolution TEXT,created_at DATETIME,updated_at DATETIME,context_json TEXT)");
        service=new ModerationService(jdbc,mapper,mock(SharedGroupService.class),mock(ServiceAccess.class),mock(AccountDataRepository.class));
    }
    void report(String id,String user,String context){jdbc.update("INSERT INTO moderation_report VALUES (?,?,'privacy','received',NULL,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,?)",id,user,context);}
    @Test void ownReportShowsTargetAndGroupWithoutLeakingSnapshotContentOrOtherAccounts(){
        report("mine","alice",mapper.writeValueAsString(Map.of("groupName","저녁 모임","memberName","신고 대상","expense",Map.of("name","식사","memo","비공개 원문"))));
        report("other","bob",mapper.writeValueAsString(Map.of("groupName","다른 계정의 모임")));
        var rows=service.reports("alice");assertEquals(1,rows.size());var row=rows.getFirst();
        assertEquals("mine",row.get("id"));assertEquals("저녁 모임",row.get("groupName"));assertEquals("신고 대상",row.get("targetName"));
        assertFalse(row.containsKey("context_json"));assertFalse(row.toString().contains("비공개 원문"));assertFalse(row.toString().contains("다른 계정"));
    }
    @Test void expenseAndGroupTargetsAreReadableAndMalformedLegacySnapshotsStillShowStatus(){
        report("expense","alice",mapper.writeValueAsString(Map.of("groupName","여행","expense",Map.of("name","택시"))));
        report("group","alice",mapper.writeValueAsString(Map.of("groupName","저녁")));
        report("legacy","alice","{bad");
        var rows=service.reports("alice");assertEquals(3,rows.size());
        assertEquals("택시",rows.stream().filter(row->row.get("id").equals("expense")).findFirst().orElseThrow().get("targetName"));
        assertEquals("저녁",rows.stream().filter(row->row.get("id").equals("group")).findFirst().orElseThrow().get("targetName"));
        var old=rows.stream().filter(row->row.get("id").equals("legacy")).findFirst().orElseThrow();assertEquals("received",old.get("status"));assertFalse(old.containsKey("context_json"));
    }
}
