package kr.jeongchongmu.ledger.service;

import java.math.BigInteger;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.exception.ServiceApiErrors;
import kr.jeongchongmu.ledger.controller.LedgerGoalController;
import kr.jeongchongmu.ledger.dto.LedgerGoalRequest;
import kr.jeongchongmu.ledger.repository.LedgerGoalRepository;
import kr.jeongchongmu.notification.service.LedgerGoalNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import org.junit.jupiter.api.*;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class LedgerGoalServiceTest {
    JdbcTemplate jdbc;LedgerGoalRepository repository;LedgerGoalService goals;LedgerConsumptionService consumption;NotificationPush push;MockMvc mvc;
    final ObjectMapper mapper=new ObjectMapper();
    final String month=YearMonth.from(LedgerGoalService.today()).toString();
    @BeforeEach void setup() throws Exception {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,deleted_at DATETIME(6))");jdbc.update("INSERT INTO `user`(id) VALUES ('alice'),('bob')");
        for(String sql:Files.readString(Path.of("src/main/resources/db/migration/mysql/V35__monthly_consumption_goals.sql")).split(";"))if(!sql.isBlank())jdbc.execute(sql);
        jdbc.execute("CREATE TABLE account_notification(id CHAR(36) PRIMARY KEY,user_id CHAR(36),kind VARCHAR(32),title VARCHAR(100),body VARCHAR(320),event_id VARCHAR(128),created_at DATETIME(6))");
        jdbc.execute("CREATE TABLE notification_push(notification_id CHAR(36),token VARCHAR(220))");
        repository=new LedgerGoalRepository(jdbc);consumption=mock(LedgerConsumptionService.class);push=mock(NotificationPush.class);
        when(consumption.total(anyString(),any(),any())).thenReturn(BigInteger.ZERO);
        var target=new LedgerGoalService(repository,consumption,new LedgerGoalNotifications(jdbc,push));
        var proxy=new ProxyFactory(target);proxy.setProxyTargetClass(true);proxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(ds),new AnnotationTransactionAttributeSource()));goals=(LedgerGoalService)proxy.getProxy();
        var auth=mock(AuthService.class);when(auth.me(any())).thenAnswer(call->{String header=call.getArgument(0);if("Bearer alice".equals(header))return Map.of("id","alice");if("Bearer bob".equals(header))return Map.of("id","bob");throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);});
        mvc=MockMvcBuilders.standaloneSetup(new LedgerGoalController(auth,goals)).setControllerAdvice(new ServiceApiErrors()).build();
    }
    LedgerGoalRequest request(Long amount,long revision,long settings,boolean threshold,boolean reminder){return new LedgerGoalRequest(mapper.valueToTree(amount),revision,threshold,reminder,settings);}
    void setTotal(long total){when(consumption.total(anyString(),any(),any())).thenReturn(BigInteger.valueOf(total));}
    void evaluate(){goals.evaluate("alice",ZonedDateTime.of(LedgerGoalService.today(),LocalTime.NOON,ZoneId.of("Asia/Seoul")));}
    int notices(){return jdbc.queryForObject("SELECT COUNT(*) FROM account_notification",Integer.class);}

    @Test void goalsArePrivateVersionedIndependentAndNeverAutomaticallyCarriedOver() throws Exception {
        mvc.perform(get("/api/ledger/goals?month="+month)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/ledger/goals/"+month).contentType("application/json").content(mapper.writeValueAsString(request(1000000L,0,0,true,true)))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/ledger/goals/"+month).header("Authorization","Bearer alice").contentType("application/json").content(mapper.writeValueAsString(request(1000000L,0,0,true,true)))).andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        assertNull(goals.get("bob",month).get("amount"));
        String next=YearMonth.parse(month).plusMonths(1).toString();
        assertNull(goals.get("alice",next).get("amount"));assertEquals(1000000L,goals.get("alice",next).get("previousAmount"));
        goals.save("alice",next,request(1500000L,0,1,true,true));assertEquals(1000000L,goals.get("alice",month).get("amount"));
        assertEquals(HttpStatus.CONFLICT,assertThrows(ResponseStatusException.class,()->goals.save("alice",month,request(1L,1,1,true,true))).getStatusCode());
        goals.save("alice",month,request(null,1,2,true,true));assertNull(goals.get("alice",month).get("amount"));
        assertEquals(1500000L,goals.get("alice",next).get("amount"));assertEquals(0,notices());
    }
    @Test void rejectsInvalidAmountsMonthsAndStaleWritesWithoutChangingGoals() throws Exception {
        for(String amount:List.of("0","-1","1.1","9007199254740992","\"100\"")) {
            var body="{\"amount\":"+amount+",\"expectedRevision\":0,\"settingsRevision\":0,\"thresholdEnabled\":true,\"reminderEnabled\":true}";
            mvc.perform(post("/api/ledger/goals/"+month).header("Authorization","Bearer alice").contentType("application/json").content(body)).andExpect(status().isBadRequest());
        }
        for(String value:List.of("2026-13","2026-1","1899-12",YearMonth.parse(month).plusMonths(2).toString()))mvc.perform(get("/api/ledger/goals?month="+value).header("Authorization","Bearer alice")).andExpect(status().isBadRequest());
        goals.save("alice",month,request(100L,0,0,true,true));
        assertThrows(ResponseStatusException.class,()->goals.save("alice",month,request(200L,0,1,true,true)));
        assertEquals(100L,goals.get("alice",month).get("amount"));
    }
    @Test void sendsEachCrossingOnceAndJumpingTo100Skips80EvenAfterSpendingFalls() {
        goals.save("alice",month,request(100L,0,0,true,true));setTotal(79);evaluate();assertEquals(0,notices());
        setTotal(80);evaluate();evaluate();assertEquals(1,notices());
        setTotal(100);evaluate();setTotal(20);evaluate();setTotal(120);evaluate();assertEquals(2,notices());
        setTotal(0);goals.save("bob",month,request(100L,0,0,true,true));setTotal(120);
        goals.evaluate("bob",ZonedDateTime.of(LedgerGoalService.today(),LocalTime.NOON,ZoneId.of("Asia/Seoul")));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id='bob'",Integer.class));assertEquals(100,repository.goal("bob",month).notifiedLevel());
        assertTrue(jdbc.queryForObject("SELECT title FROM account_notification WHERE user_id='bob'",String.class).contains("도달"));
    }
    @Test void savingOrRemovingGoalsAndDisablingNotificationsDoesNotCreateThresholdAlerts() {
        setTotal(90);goals.save("alice",month,request(100L,0,0,true,true));evaluate();assertEquals(0,notices());
        goals.save("alice",month,request(50L,1,1,true,true));evaluate();assertEquals(0,notices());
        goals.save("alice",month,request(null,2,2,false,false));evaluate();assertEquals(0,notices());
        goals.save("bob",month,request(1000L,0,0,false,false));setTotal(1000);
        goals.evaluate("bob",ZonedDateTime.now(ZoneId.of("Asia/Seoul")));assertEquals(0,notices());assertEquals(100,repository.goal("bob",month).notifiedLevel());
    }
    @Test void concurrentSchedulerRunsAndDeliveryFailuresDoNotDuplicateOrLoseAlerts() throws Exception {
        goals.save("alice",month,request(100L,0,0,true,true));setTotal(100);
        doThrow(new IllegalStateException("queue unavailable")).when(push).enqueue(anyString(),anyString(),any());
        assertThrows(IllegalStateException.class,this::evaluate);assertEquals(0,notices());assertEquals(0,repository.goal("alice",month).notifiedLevel());
        doNothing().when(push).enqueue(anyString(),anyString(),any());
        try(var executor=Executors.newFixedThreadPool(2)) {var a=executor.submit(this::evaluate);var b=executor.submit(this::evaluate);a.get(10,TimeUnit.SECONDS);b.get(10,TimeUnit.SECONDS);}
        assertEquals(1,notices());assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM ledger_goal_notice",Integer.class));
    }
    @Test void remindersRespectKoreanLastDayEveningLeapYearsYearRolloverAndExistingNextGoal() {
        repository.saveSettings("alice",true,true,repository.settings("alice"));
        goals.evaluate("alice",ZonedDateTime.parse("2024-02-28T20:00:00+09:00"));assertEquals(0,notices());
        goals.evaluate("alice",ZonedDateTime.parse("2024-02-29T10:59:00Z"));assertEquals(0,notices());
        goals.evaluate("alice",ZonedDateTime.parse("2024-02-29T11:00:00Z"));goals.evaluate("alice",ZonedDateTime.parse("2024-02-29T23:59:00+09:00"));assertEquals(1,notices());
        goals.evaluate("alice",ZonedDateTime.parse("2024-03-01T00:00:00+09:00"));assertEquals(1,notices());
        repository.save("alice","2025-01",100L,repository.goal("alice","2025-01"),0);
        goals.evaluate("alice",ZonedDateTime.parse("2024-12-31T20:00:00+09:00"));assertEquals(1,notices());
        goals.evaluate("alice",ZonedDateTime.parse("2025-12-31T20:00:00+09:00"));assertEquals(2,notices());
        assertEquals("ledger:2026-01",jdbc.queryForObject("SELECT event_id FROM account_notification WHERE event_id='ledger:2026-01'",String.class));
        goals.evaluate("bob",ZonedDateTime.parse("2025-12-31T20:00:00+09:00"));assertEquals(2,notices());
        repository.saveSettings("alice",true,false,repository.settings("alice"));goals.evaluate("alice",ZonedDateTime.parse("2026-01-31T20:00:00+09:00"));assertEquals(2,notices());
    }
    @Test void integerThresholdsRemainExactForLargeTotalsAndTinyGoals() {
        long max=9_007_199_254_740_991L;
        assertEquals(0,LedgerGoalService.level(BigInteger.valueOf(max).multiply(BigInteger.valueOf(8)).divide(BigInteger.TEN),max));
        assertEquals(100,LedgerGoalService.level(BigInteger.valueOf(max).multiply(BigInteger.valueOf(3)),max));
        assertEquals(100,LedgerGoalService.level(BigInteger.ONE,1));
    }

    @Test void changedGoalsAndDisabledPreferencesCancelQueuedPushesButPreserveNotificationHistory() {
        goals.save("alice",month,request(100L,0,0,true,true));setTotal(80);evaluate();
        String id=jdbc.queryForObject("SELECT id FROM account_notification",String.class);
        jdbc.update("INSERT INTO notification_push VALUES (?,'device')",id);
        goals.save("alice",month,request(200L,1,1,true,true));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM notification_push",Integer.class));assertEquals(1,notices());
        String next=YearMonth.parse(month).plusMonths(1).toString();
        var notifications=new LedgerGoalNotifications(jdbc,push);
        notifications.send("alice",next,"ledger_goal_reminder","내일이면 새로운 달이에요!","다음 달 목표를 정해보세요.");
        String reminder=jdbc.queryForObject("SELECT id FROM account_notification WHERE kind='ledger_goal_reminder'",String.class);
        jdbc.update("INSERT INTO notification_push VALUES (?,'device')",reminder);
        goals.save("alice",next,request(300L,0,2,true,true));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM notification_push",Integer.class));
        jdbc.update("INSERT INTO notification_push VALUES (?,'device')",id);jdbc.update("INSERT INTO notification_push VALUES (?,'device')",reminder);
        goals.save("alice",month,request(200L,2,3,false,false));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM notification_push",Integer.class));assertEquals(2,notices());
    }
}
