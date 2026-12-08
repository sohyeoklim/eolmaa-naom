package kr.jeongchongmu.user.service;

import java.nio.file.*;
import java.time.*;
import java.util.*;
import kr.jeongchongmu.user.repository.DataRetentionRepository;
import org.junit.jupiter.api.*;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import static org.junit.jupiter.api.Assertions.*;

class DataRetentionServiceTest {
    JdbcTemplate jdbc;DataRetentionService service;
    final LocalDateTime now=LocalDateTime.of(2026,12,8,4,0),expired=now.minusYears(1).minusSeconds(1),fresh=now.minusYears(1).plusSeconds(1);
    @BeforeEach void setup()throws Exception {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY)");jdbc.update("INSERT INTO `user` VALUES ('member')");
        for(String file:List.of("V16__account_support_and_release.sql","V24__account_settlement_archive.sql","V37__retention_and_access_logs.sql"))
            for(String sql:Files.readString(Path.of("src/main/resources/db/migration/mysql",file)).split(";"))if(!sql.isBlank())jdbc.execute(sql);
        var proxy=new ProxyFactory(new DataRetentionService(new DataRetentionRepository(jdbc),1));proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(ds),new AnnotationTransactionAttributeSource()));service=(DataRetentionService)proxy.getProxy();
    }
    void ticket(String id,LocalDateTime created){jdbc.update("INSERT INTO support_ticket(id,user_id,ticket_type,title,body,status,idempotency_key,created_at,updated_at) VALUES (?,'member','improvement','의견','본문','received',?,?,?)",id,id,created,created);}
    void report(String id,String status,LocalDateTime resolved){jdbc.update("INSERT INTO moderation_report(id,user_id,group_id,reason,detail,status,idempotency_key,created_at,updated_at,resolved_at) VALUES (?,'member','group','other','내용',?,?,?,?,?)",id,status,id,expired,expired,resolved);}
    void archive(String id,String status,LocalDateTime completed){
        jdbc.update("INSERT INTO account_deletion_request(id,user_id,status,requested_at,completed_at) VALUES (?,'member',?,?,?)",id,status,expired,completed);
        jdbc.update("INSERT INTO account_settlement_archive VALUES (?,?,?,'owner_deleted','보관본',?)",id,id,id,expired);
    }
    int count(String table){return jdbc.queryForObject("SELECT COUNT(*) FROM "+table,Integer.class);}
    @Test void deletesOnlyExpiredRecordsIncludingChildrenAndPreservesUnresolvedAndActiveOriginals(){
        ticket("expired",expired);ticket("fresh",fresh);
        jdbc.update("INSERT INTO support_attachment VALUES ('image','expired',X'01')");jdbc.update("INSERT INTO support_reply VALUES ('reply','expired','member','답변',?)",expired);
        report("resolved-old","resolved",expired);report("resolved-fresh","resolved",fresh);report("open-old","received",null);
        archive("archive","completed",expired);
        jdbc.execute("CREATE TABLE account_data(payload LONGTEXT)");jdbc.update("INSERT INTO account_data VALUES ('남은 모임원의 공동 원본과 정산 금액')");
        jdbc.update("INSERT INTO admin_audit(id,admin_id,action,target_id,created_at) VALUES ('audit','member','ticket.read','expired',?)",expired);
        var result=service.purgeBatch(now);
        assertEquals(4,result.total());assertEquals(0,count("support_attachment"));assertEquals(0,count("support_reply"));assertEquals(1,count("support_ticket"));
        assertEquals(2,count("moderation_report"));assertEquals(0,count("account_settlement_archive"));assertEquals(0,count("admin_audit"));
        assertEquals("남은 모임원의 공동 원본과 정산 금액",jdbc.queryForObject("SELECT payload FROM account_data",String.class));
        assertEquals(1,count("retention_run"));assertEquals(0,service.purgeBatch(now).total());
    }
    @Test void usesCompletedWithdrawalDateAndDoesNotPurgeInProgressArchives(){
        archive("archive","processing",null);assertEquals(0,service.purgeBatch(now).archives());
        jdbc.update("UPDATE account_deletion_request SET status='completed',completed_at=?",fresh);assertEquals(0,service.purgeBatch(now).archives());
        jdbc.update("UPDATE account_deletion_request SET completed_at=?",now.minusYears(1));assertEquals(1,service.purgeBatch(now).archives());
    }
    @Test void batchesLargeQueuesAndIncludesExactExpiryBoundary(){
        for(int i=0;i<251;i++)ticket("ticket-"+i,now.minusYears(1));
        assertEquals(200,service.purgeBatch(now).tickets());assertEquals(51,service.purgeBatch(now).tickets());assertEquals(0,service.purgeBatch(now).tickets());
    }
    @Test void failedDeletionRollsBackAttachmentsRepliesAndAuditResult(){
        ticket("held",expired);jdbc.update("INSERT INTO support_attachment VALUES ('image','held',X'01')");
        jdbc.execute("CREATE TABLE deletion_guard(ticket_id CHAR(36),FOREIGN KEY(ticket_id) REFERENCES support_ticket(id))");jdbc.update("INSERT INTO deletion_guard VALUES ('held')");
        assertThrows(RuntimeException.class,()->service.purgeBatch(now));assertEquals(1,count("support_attachment"));assertEquals(1,count("support_ticket"));assertEquals(0,count("retention_run"));
    }
    @Test void supportsTwoYearAuditRetentionWithoutShorteningOtherPeriods(){
        jdbc.update("INSERT INTO admin_audit(id,admin_id,action,target_id,created_at) VALUES ('audit','member','read','id',?)",expired);
        var extended=new DataRetentionService(new DataRetentionRepository(jdbc),2);assertEquals(0,extended.purgeBatch(now).audit());
        assertThrows(IllegalArgumentException.class,()->new DataRetentionService(new DataRetentionRepository(jdbc),0));
    }
    @Test void reportResolutionPreservesFirstCompletionButReopeningResetsExpiry(){
        report("report","processing",null);
        var access=new kr.jeongchongmu.global.security.ServiceAccess(jdbc,null,"");
        var moderation=new kr.jeongchongmu.moderation.service.ModerationService(jdbc,new tools.jackson.databind.ObjectMapper(),null,access,null);
        moderation.resolve("member","report","resolved","처리 완료");
        var completed=jdbc.queryForObject("SELECT resolved_at FROM moderation_report",java.sql.Timestamp.class);assertNotNull(completed);
        moderation.resolve("member","report","resolved","안내 수정");assertEquals(completed,jdbc.queryForObject("SELECT resolved_at FROM moderation_report",java.sql.Timestamp.class));
        moderation.resolve("member","report","processing","재검토");assertNull(jdbc.queryForObject("SELECT resolved_at FROM moderation_report",java.sql.Timestamp.class));
    }
    @Test void auditCapturesRequestContextWithoutQueryStringsOrContents(){
        var request=new org.springframework.mock.web.MockHttpServletRequest("GET","/api/service/admin/tickets/id");request.setRemoteAddr("192.0.2.1");request.setQueryString("email=private@example.test");
        org.springframework.web.context.request.RequestContextHolder.setRequestAttributes(new org.springframework.web.context.request.ServletRequestAttributes(request));
        try{new kr.jeongchongmu.global.security.ServiceAccess(jdbc,null,"").audit("member","ticket.read","id");}
        finally{org.springframework.web.context.request.RequestContextHolder.resetRequestAttributes();}
        var row=jdbc.queryForMap("SELECT * FROM admin_audit");assertEquals("192.0.2.1",row.get("source_ip"));assertEquals("GET",row.get("request_method"));assertEquals("/api/service/admin/tickets/id",row.get("request_path"));assertFalse(row.toString().contains("private@example.test"));
    }
}
