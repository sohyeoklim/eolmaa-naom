package kr.jeongchongmu.group.service;

import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.group.controller.GroupChangesController;
import kr.jeongchongmu.group.dto.GroupChangeSnapshot;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.junit.jupiter.api.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class GroupChangeStreamTest {
    @Configuration @EnableTransactionManagement
    static class Config {
        @Bean AuthService auth() { return mock(AuthService.class); }
        @Bean SharedGroupService groups() { return mock(SharedGroupService.class); }
        @Bean GroupChangeStream streams(AuthService auth,SharedGroupService groups) { return new GroupChangeStream(auth,groups); }
        @Bean DriverManagerDataSource dataSource() { return new DriverManagerDataSource("jdbc:h2:mem:"+java.util.UUID.randomUUID()+";MODE=MySQL;DB_CLOSE_DELAY=-1","sa",""); }
        @Bean PlatformTransactionManager transactions(DriverManagerDataSource ds) { return new DataSourceTransactionManager(ds); }
    }
    AnnotationConfigApplicationContext context;
    AuthService auth;
    SharedGroupService groups;
    GroupChangeStream streams;
    JdbcTemplate jdbc;
    AccountDataRepository accounts;
    TransactionTemplate tx;
    MockMvc mvc;
    AtomicReference<String> version;
    final String token="Bearer private-session";

    @BeforeEach void setup() {
        context=new AnnotationConfigApplicationContext(Config.class);
        auth=context.getBean(AuthService.class);groups=context.getBean(SharedGroupService.class);streams=context.getBean(GroupChangeStream.class);
        jdbc=new JdbcTemplate(context.getBean(DriverManagerDataSource.class));
        jdbc.execute("CREATE TABLE account_data(user_id VARCHAR(50),revision BIGINT,payload LONGTEXT,created_at TIMESTAMP)");
        jdbc.execute("CREATE TABLE account_data_head(user_id VARCHAR(50) PRIMARY KEY,revision BIGINT)");
        jdbc.update("INSERT INTO account_data_head VALUES ('owner',0)");
        accounts=new AccountDataRepository(jdbc,new ObjectMapper(),context);
        tx=new TransactionTemplate(context.getBean(PlatformTransactionManager.class));
        version=new AtomicReference<>("v1");
        when(auth.me(token)).thenReturn(Map.of("id","member"));
        when(auth.me(null)).thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        when(groups.changeSnapshot("member","group")).thenAnswer(call->new GroupChangeSnapshot("group","owner",version.get()));
        mvc=MockMvcBuilders.standaloneSetup(new GroupChangesController(auth,groups,streams)).build();
    }
    @AfterEach void cleanup() { context.close(); }
    MvcResult open() throws Exception {
        return mvc.perform(get("/api/shared-groups/group/events").header("Authorization",token))
            .andExpect(status().isOk()).andExpect(request().asyncStarted())
            .andExpect(header().string("Cache-Control","no-store, no-transform")).andReturn();
    }
    String body(MvcResult result) throws Exception { return result.getResponse().getContentAsString(); }

    @Test void streamsOnlyCommittedAccountWritesAndDoesNotLeakSessionOrContents() throws Exception {
        var result=open();assertTrue(body(result).contains("v1"));
        tx.executeWithoutResult(status->{
            version.set("v2");accounts.save("owner",1,"{\"private\":\"private-ledger\"}");
            assertFalse(bodyUnchecked(result).contains("v2"));
        });
        assertTrue(body(result).contains("v2"));
        tx.executeWithoutResult(status->{version.set("rolled-back");accounts.save("owner",2,"{}");status.setRollbackOnly();});
        assertFalse(body(result).contains("rolled-back"));
        version.set("v2");
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_data",Integer.class));
        assertFalse(body(result).contains("private-session"));assertFalse(body(result).contains("private-ledger"));assertFalse(body(result).contains("ownerUserId"));
    }
    String bodyUnchecked(MvcResult result) { try { return body(result); } catch(Exception error) { throw new RuntimeException(error); } }

    @Test void heartbeatCatchesOtherInstancesAndStopsRevokedOrExpiredSessions() throws Exception {
        var result=open();version.set("from-other-instance");streams.heartbeat();
        assertTrue(body(result).contains("from-other-instance"));
        when(groups.changeSnapshot("member","group")).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        streams.heartbeat();assertTrue(body(result).contains("access-revoked"));
        String closed=body(result);version.set("after-revocation");streams.heartbeat();assertEquals(closed,body(result));
        doReturn(new GroupChangeSnapshot("group","owner","v1")).when(groups).changeSnapshot("member","group");
        var second=open();when(auth.me(token)).thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        streams.heartbeat();assertTrue(body(second).contains("access-revoked"));
    }

    @Test void unauthorizedAndNonMembersCannotSubscribeOrReadVersions() throws Exception {
        mvc.perform(get("/api/shared-groups/group/events")).andExpect(status().isUnauthorized());
        when(groups.changeSnapshot("member","group")).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        mvc.perform(get("/api/shared-groups/group/events").header("Authorization",token)).andExpect(status().isNotFound());
        mvc.perform(get("/api/shared-groups/group/version").header("Authorization",token)).andExpect(status().isNotFound());
    }

    @Test void reconnectStartsWithCurrentVersionAndEachUserHasABoundedConnectionCount() throws Exception {
        open();version.set("latest");assertTrue(body(open()).contains("latest"));
        for(int i=0;i<6;i++)open();
        mvc.perform(get("/api/shared-groups/group/events").header("Authorization",token)).andExpect(status().isTooManyRequests());
        streams.stop();assertTrue(body(open()).contains("latest"));
    }

    @Test void versionIgnoresJsonObjectOrderButChangesWithAmountsOrOwner() {
        var mapper=new ObjectMapper();
        var first=mapper.readTree("{\"id\":\"event\",\"expense\":{\"amount\":10,\"name\":\"밥\"}}");
        var reordered=mapper.readTree("{\"expense\":{\"name\":\"밥\",\"amount\":10},\"id\":\"event\"}");
        assertEquals(GroupVersions.of("owner",first,mapper),GroupVersions.of("owner",reordered,mapper));
        assertNotEquals(GroupVersions.of("owner",first,mapper),GroupVersions.of("next-owner",first,mapper));
        assertNotEquals(GroupVersions.of("owner",first,mapper),GroupVersions.of("owner",mapper.readTree("{\"id\":\"event\",\"expense\":{\"amount\":20,\"name\":\"밥\"}}"),mapper));
    }
}
