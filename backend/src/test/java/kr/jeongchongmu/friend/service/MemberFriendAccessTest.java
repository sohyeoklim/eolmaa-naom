package kr.jeongchongmu.friend.service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.friend.controller.MemberFriendController;
import kr.jeongchongmu.group.controller.SharedGroupController;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.user.controller.AccountDataController;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import kr.jeongchongmu.user.service.AccountDataService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

class MemberFriendAccessTest {
    private static final String A = "10000000-0000-0000-0000-000000000001";
    private static final String B = "10000000-0000-0000-0000-000000000002";
    private static final String C = "10000000-0000-0000-0000-000000000003";
    private static final String FRIENDS = "/api/member-friends";
    private static final String SHARING = "/api/shared-groups";
    private final ObjectMapper mapper = new ObjectMapper();
    private JdbcTemplate jdbc;
    private MockMvc mvc;

    @BeforeEach
    void setup() throws Exception {
        var ds = new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", "");
        var transactions = new DataSourceTransactionManager(ds);
        jdbc = new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,nickname VARCHAR(50),deleted_at DATETIME(6))");
        jdbc.execute("CREATE TABLE auth_session(token_hash CHAR(64) PRIMARY KEY,user_id CHAR(36),expires_at DATETIME(6))");
        for (String id : List.of(A, B, C)) jdbc.update("INSERT INTO `user`(id,nickname) VALUES (?,?)", id, id);
        for (String migration : List.of("V8__account_data.sql", "V9__shared_group.sql", "V11__member_friendship.sql", "V13__group_notifications.sql", "V16__account_support_and_release.sql")) {
            String sql = Files.readString(Path.of("src/main/resources/db/migration/mysql", migration)).replaceAll("(?m)--.*$", "").replace(" CHARACTER SET ascii COLLATE ascii_bin", "");
            for (String statement : sql.split(";")) {
                if (statement.stripLeading().startsWith("CREATE TABLE")) jdbc.execute(statement);
            }
        }

        var auth = mock(AuthService.class);
        when(auth.me(any())).thenAnswer(invocation -> {
            String authorization = invocation.getArgument(0);
            for (String id : List.of(A, B, C)) if (("Bearer " + id).equals(authorization)) return Map.of("id", id);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        });
        var notifications = new GroupNotifications(jdbc, mapper, new NotificationPush(jdbc, mapper, false, ""));
        var sharing = transactional(new SharedGroupService(jdbc, mapper, notifications), transactions);
        var friends = transactional(new MemberFriendService(jdbc), transactions);
        var account = transactional(new AccountDataController(transactional(new AccountDataService(jdbc,mapper,auth,sharing,new AccountDataRepository(jdbc,mapper,event -> {})),transactions)), transactions);
        mvc = MockMvcBuilders.standaloneSetup(new MemberFriendController(auth, friends),
            new SharedGroupController(auth, sharing), account).build();
    }

    @SuppressWarnings("unchecked")
    private static <T> T transactional(T target, DataSourceTransactionManager transactions) {
        var proxy = new ProxyFactory(target);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(transactions, new AnnotationTransactionAttributeSource()));
        return (T) proxy.getProxy();
    }

    private ResultActions postAs(String user, String path, Object data) throws Exception {
        return mvc.perform(post(path).header("Authorization", "Bearer " + user)
            .contentType("application/json").content(mapper.writeValueAsString(data)));
    }

    private JsonNode getAs(String user, String path) throws Exception {
        return json(mvc.perform(get(path).header("Authorization", "Bearer " + user)));
    }

    private JsonNode json(ResultActions response) throws Exception {
        return mapper.readTree(response.andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
    }

    private String friendRequest(String from, String to) throws Exception {
        return json(postAs(from, FRIENDS + "/requests", Map.of("memberCode", to)))
            .path("outgoing").get(0).path("id").asText();
    }

    @Test
    void onlyRecipientCanAcceptAndBothAccountsSeeTheFriend() throws Exception {
        mvc.perform(get(FRIENDS)).andExpect(status().isUnauthorized());
        postAs(A, FRIENDS + "/requests", Map.of("memberCode", A)).andExpect(status().isBadRequest());
        String id = friendRequest(A, B);
        assertEquals(id, friendRequest(A, B));
        assertEquals(id, json(postAs(B, FRIENDS + "/requests", Map.of("memberCode", A))).path("incoming").get(0).path("id").asText());
        assertTrue(getAs(C, FRIENDS).path("incoming").isEmpty());
        postAs(C, FRIENDS + "/requests/" + id + "/accept", Map.of()).andExpect(status().isNotFound());
        postAs(A, FRIENDS + "/requests/" + id + "/accept", Map.of()).andExpect(status().isNotFound());
        assertTrue(getAs(A, FRIENDS).path("friends").isEmpty());
        postAs(B, FRIENDS + "/requests/" + id + "/accept", Map.of()).andExpect(status().isOk());
        assertEquals(A, getAs(B, FRIENDS).path("friends").get(0).path("userId").asText());
        assertEquals(B, getAs(A, FRIENDS).path("friends").get(0).path("userId").asText());
        postAs(B, FRIENDS + "/requests/" + id + "/remove", Map.of()).andExpect(status().isOk());
        assertTrue(getAs(A, FRIENDS).path("friends").isEmpty());
        String nextId = friendRequest(A, B);
        assertNotEquals(id, nextId);
        postAs(A, FRIENDS + "/requests/" + nextId + "/remove", Map.of()).andExpect(status().isOk());
        assertTrue(getAs(B, FRIENDS).path("incoming").isEmpty());
        String declinedId = friendRequest(A, B);
        postAs(B, FRIENDS + "/requests/" + declinedId + "/decline", Map.of()).andExpect(status().isOk());
        assertTrue(getAs(A, FRIENDS).path("outgoing").isEmpty());
    }

    private Map<String, Object> event(String id, String linked, String pending) {
        return Map.of("id", id, "name", id, "people", List.of(
            Map.of("id", "self:" + A, "name", "총무"), Map.of("id", "member:" + linked, "name", "친구"),
            Map.of("id", "member:" + pending, "name", "요청 대기"), Map.of("id", "guest", "name", "이름 친구")),
            "expenses", List.of(), "payments", List.of());
    }

    private ResultActions save(int revision, List<?> events) throws Exception {
        return postAs(A, "/api/account-data", Map.of("expectedRevision", revision,
            "data", Map.of("friends", List.of(), "groups", List.of(), "events", events)));
    }

    @Test
    void savingNewEventInvitesAcceptedFriendOnceAndStillRequiresGroupAcceptance() throws Exception {
        String friendship = friendRequest(A, B);
        postAs(B, FRIENDS + "/requests/" + friendship + "/accept", Map.of()).andExpect(status().isOk());
        String waiting = friendRequest(A, C);
        var first = event("저녁 모임", friendship, waiting);
        var second = event("다른 모임", friendship, waiting);
        var third = event("세 번째 모임", friendship, waiting);

        save(0, List.of(first)).andExpect(status().isOk());
        var own = getAs(A, SHARING).path("owned").get(0);
        String groupId = own.path("id").asText();
        var pending = getAs(B, SHARING).path("invitations").get(0);
        String invitationId = pending.path("id").asText();
        assertEquals("저녁 모임", pending.path("groupName").asText());
        assertTrue(getAs(C, SHARING).path("invitations").isEmpty());
        assertTrue(getAs(B, SHARING).path("joined").isEmpty());
        mvc.perform(get(SHARING + "/" + groupId).header("Authorization", "Bearer " + B))
            .andExpect(status().isNotFound());

        save(0, List.of(second, first)).andExpect(status().isConflict());
        save(1, List.of(first)).andExpect(status().isOk());
        assertEquals(1, getAs(B, SHARING).path("invitations").size());
        assertEquals(invitationId, getAs(B, SHARING).path("invitations").get(0).path("id").asText());

        postAs(B, SHARING + "/invitations/" + invitationId + "/accept", Map.of()).andExpect(status().isOk());
        var shared = getAs(B, SHARING + "/" + groupId);
        assertEquals("member:" + friendship, shared.path("sharing").path("memberId").asText());
        assertFalse(shared.toString().contains(B));
        assertTrue(shared.path("readOnly").asBoolean());

        save(2, List.of(second, first)).andExpect(status().isOk());
        assertEquals("다른 모임", getAs(B, SHARING).path("invitations").get(0).path("groupName").asText());

        postAs(B, FRIENDS + "/requests/" + friendship + "/remove", Map.of()).andExpect(status().isOk());
        save(3, List.of(third, second, first)).andExpect(status().isOk());
        assertEquals(1, getAs(B, SHARING).path("invitations").size());
        assertEquals(1, getAs(B, SHARING).path("joined").size());
    }
}
