package kr.jeongchongmu.group.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.group.controller.SharedGroupController;
import kr.jeongchongmu.group.controller.GroupChangesController;
import kr.jeongchongmu.group.controller.GroupDisconnectController;
import kr.jeongchongmu.group.repository.GroupDisconnectRepository;
import kr.jeongchongmu.group.repository.SharedGroupReadRepository;
import kr.jeongchongmu.notification.controller.GroupNotificationsController;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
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

/** Isolated SQL + HTTP authorization tests. No network server or user's MySQL is used. */
class SharedGroupAccessTest {
    @org.springframework.context.annotation.Configuration
    @org.springframework.transaction.annotation.EnableTransactionManagement
    static class StreamEvents {}
    JdbcTemplate jdbc;
    SharedGroupService service;
    GroupNotifications notifications;
    GroupDisconnectService disconnects;
    DataSourceTransactionManager transactions;
    MockMvc mvc;
    ObjectMapper mapper=new ObjectMapper();
    final String owner="owner",member="member",outsider="outsider";
    @BeforeEach void setup() throws Exception {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
        jdbc=new JdbcTemplate(ds);
        transactions = new DataSourceTransactionManager(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,nickname VARCHAR(50),deleted_at DATETIME(6))");
        String identityMigration=Files.readString(Path.of("src/main/resources/db/migration/mysql/V10__user_full_name.sql")).replaceAll("(?m)--.*$", "");
        jdbc.execute(identityMigration);
        jdbc.execute("CREATE TABLE local_account(user_id CHAR(36) PRIMARY KEY,email VARCHAR(254) UNIQUE)");
        jdbc.execute("CREATE TABLE auth_session(token_hash CHAR(64) PRIMARY KEY,user_id CHAR(36),expires_at DATETIME(6))");
        jdbc.execute("CREATE TABLE account_data_head(user_id CHAR(36) PRIMARY KEY,revision BIGINT)");
        jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),revision BIGINT,payload LONGTEXT,created_at DATETIME(6),PRIMARY KEY(user_id,revision))");
        for (String file : List.of("V9__shared_group.sql", "V11__member_friendship.sql", "V12__closed_group_join_links.sql", "V13__group_notifications.sql", "V16__account_support_and_release.sql", "V17__group_leave_history.sql", "V26__group_disconnect_requests.sql")) {
            String migration = Files.readString(Path.of("src/main/resources/db/migration/mysql", file)).replaceAll("(?m)--.*$", "").replace(" CHARACTER SET ascii COLLATE ascii_bin", "");
            for (String statement : migration.split(";")) if (!statement.isBlank()) jdbc.execute(statement);
        }
        for(String id:List.of(owner,member,outsider)) {
            jdbc.update("INSERT INTO `user`(id,nickname) VALUES (?,?)",id,id);
            jdbc.update("INSERT INTO local_account VALUES (?,?)",id,id+"@example.test");
            jdbc.update("INSERT INTO account_data_head VALUES (?,0)",id);
        }
        assertNull(jdbc.queryForObject("SELECT full_name FROM `user` WHERE id=?",String.class,member));
        jdbc.update("UPDATE `user` SET full_name=? WHERE id=?","총무의 비공개 성명",owner);
        saveRaw(owner,0,document("private-friend","dinner",90000));
        saveRaw(member,0,document("member-private","own-dinner",100));
        var push = new NotificationPush(jdbc, mapper, false, "");
        notifications = transactional(new GroupNotifications(jdbc, mapper, push));
        service = transactional(new SharedGroupService(jdbc, mapper, notifications, new SharedGroupReadRepository(jdbc, mapper)));
        disconnects=transactional(new GroupDisconnectService(new GroupDisconnectRepository(jdbc),service,notifications));
        var auth=mock(AuthService.class);
        when(auth.me(any())).thenAnswer(invocation->{String header=invocation.getArgument(0);for(String id:List.of(owner,member,outsider))if(("Bearer "+id).equals(header))return Map.of("id",id);throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);});
        mvc=MockMvcBuilders.standaloneSetup(new SharedGroupController(auth,service),new GroupDisconnectController(auth,disconnects), transactional(new AccountDataController(transactional(new AccountDataService(jdbc,mapper,auth,service,new AccountDataRepository(jdbc,mapper,event -> {}))))),
            new GroupNotificationsController(auth, notifications, push)).build();
    }

    @SuppressWarnings("unchecked") private <T> T transactional(T target) {
        var proxy=new ProxyFactory(target);proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(transactions,new AnnotationTransactionAttributeSource()));
        return (T) proxy.getProxy();
    }
    JsonNode document(String friend,String id,int amount) {
        return mapper.valueToTree(Map.of("friends",List.of(Map.of("name",friend)),"groups",List.of(),"events",List.of(
            Map.of("id",id,"name",id,"people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","비회원 이름"),Map.of("id","c","name","다른 게스트")),"expenses",List.of(Map.of("id","expense","name","저녁","date","2026-12-01","payer","a","amount",amount,"items",List.of(Map.of("mode","equal","amount",amount,"people",List.of("a","b"))))),"payments",List.of()),
            Map.of("id","secret","name","unrelated-secret","people",List.of(),"expenses",List.of(),"payments",List.of()))));
    }
    void saveRaw(String user,long revision,JsonNode data) {
        jdbc.update("INSERT INTO account_data VALUES (?,?,?,CURRENT_TIMESTAMP)",user,revision,mapper.writeValueAsString(data));
        jdbc.update("UPDATE account_data_head SET revision=? WHERE user_id=?",revision,user);
    }
    Map<String,Object> invite() { return service.invite(owner,"dinner","a","b",member); }
    String gid(Map<String,Object> invitation) { return (String)invitation.get("groupId"); }
    String iid(Map<String,Object> invitation) { return (String)invitation.get("id"); }

    String joinedGroup() { var invitation=invite();service.respond(member,iid(invitation),true);return gid(invitation); }
    String disconnectRequest(String group) { return (String)disconnects.request(member,group).get("id"); }

    @Test void memberCanRequestOnlyTheirCurrentBindingAndOtherMembersCannotSeeIt() throws Exception {
        String id=joinedGroup();
        mvc.perform(post("/api/shared-groups/"+id+"/disconnect-requests")).andExpect(status().isUnauthorized());
        assertThrows(ResponseStatusException.class,()->disconnects.request(outsider,id));
        assertThrows(ResponseStatusException.class,()->disconnects.request(owner,id));
        var response=mvc.perform(post("/api/shared-groups/"+id+"/disconnect-requests").header("Authorization","Bearer member")
            .contentType("application/json").content("{\"userId\":\"outsider\",\"memberId\":\"c\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("pending")).andReturn();
        String request=mapper.readTree(response.getResponse().getContentAsByteArray()).path("id").asText();
        assertEquals(member,jdbc.queryForObject("SELECT user_id FROM group_disconnect_request WHERE id=?",String.class,request));
        assertEquals("b",jdbc.queryForObject("SELECT member_id FROM group_disconnect_request WHERE id=?",String.class,request));
        assertEquals("b",service.detail(member,id).path("sharing").path("memberId").asText());
        mvc.perform(get("/api/shared-groups/"+id+"/disconnect-requests").header("Authorization","Bearer member"))
            .andExpect(jsonPath("$.role").value("member")).andExpect(jsonPath("$.requests[0].id").value(request))
            .andExpect(jsonPath("$.requests[0].requesterName").doesNotExist()).andExpect(jsonPath("$.requests[0].userId").doesNotExist());
        var other=service.invite(owner,"dinner","a","c",outsider);service.respond(outsider,(String)other.get("id"),true);
        mvc.perform(get("/api/shared-groups/"+id+"/disconnect-requests").header("Authorization","Bearer outsider"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.requests.length()").value(0));
        mvc.perform(get("/api/shared-groups/"+id+"/disconnect-requests").header("Authorization","Bearer owner"))
            .andExpect(jsonPath("$.requests.length()").value(1)).andExpect(jsonPath("$.requests[0].memberId").value("b"));
    }

    @Test void approvingDisconnectRemovesOnlyAccessAndPreservesTheEntireLedger() throws Exception {
        String id=joinedGroup(),request=disconnectRequest(id);
        String original=jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? AND revision=0",String.class,owner);
        assertEquals("pending",disconnects.request(member,id).get("status"));
        mvc.perform(post("/api/shared-groups/"+id+"/disconnect-requests/"+request+"/decision").header("Authorization","Bearer member")
            .contentType("application/json").content("{\"approve\":true}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/shared-groups/"+id+"/disconnect-requests/"+request+"/decision").header("Authorization","Bearer owner")
            .contentType("application/json").content("{}")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/shared-groups/"+id+"/disconnect-requests/"+request+"/decision").header("Authorization","Bearer owner")
            .contentType("application/json").content("{\"approve\":true}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("approved"));
        assertThrows(ResponseStatusException.class,()->service.detail(member,id));
        assertEquals(original,jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? AND revision=0",String.class,owner));
        assertEquals(0,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Integer.class,owner));
        assertEquals("approved",disconnects.decide(owner,id,request,false).get("status"));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND kind='disconnect_requested'",Integer.class,owner));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND kind='disconnect_resolved'",Integer.class,member));
        assertNull(jdbc.queryForObject("SELECT event_id FROM account_notification WHERE user_id=? AND kind='disconnect_resolved'",String.class,member));
    }

    @Test void rejectionPreservesMembershipAndANewRequestHasANewDecisionIdentity() {
        String id=joinedGroup(),first=disconnectRequest(id);
        assertEquals("rejected",disconnects.decide(owner,id,first,false).get("status"));
        assertNotNull(service.detail(member,id));
        String second=disconnectRequest(id);assertNotEquals(first,second);
        assertEquals("rejected",disconnects.decide(owner,id,first,true).get("status"));
        assertEquals("pending",jdbc.queryForObject("SELECT status FROM group_disconnect_request WHERE id=?",String.class,second));
        assertNotNull(service.detail(member,id));
    }

    @Test void finalizedGroupsCanDisconnectWithoutChangingLockedAmountsAndRequestsAreGroupScoped() {
        String id=joinedGroup();
        var data=document("private-friend","dinner",90000);
        var event=(tools.jackson.databind.node.ObjectNode)data.path("events").get(0);
        event.put("closed",true);event.put("settlementFinalized",true);saveRaw(owner,1,data);
        String request=disconnectRequest(id);
        jdbc.update("INSERT INTO shared_group(id,owner_user_id,event_id,owner_member_id,created_at) VALUES ('other-group',?,'secret','a',CURRENT_TIMESTAMP)",owner);
        assertThrows(ResponseStatusException.class,()->disconnects.decide(owner,"other-group",request,true));
        String before=jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? AND revision=1",String.class,owner);
        assertEquals("approved",disconnects.decide(owner,id,request,true).get("status"));
        assertEquals(before,jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? AND revision=1",String.class,owner));
        assertEquals(1,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Integer.class,owner));
    }

    @Test void oldRequestCannotDisconnectARelinkedAccountAndCurrentOwnerMustApprove() {
        String id=joinedGroup(),old=disconnectRequest(id);
        var joinedAt=jdbc.queryForObject("SELECT joined_at FROM shared_group_member WHERE group_id=? AND user_id=?",java.sql.Timestamp.class,id,member);
        service.removeMember(owner,id,member);
        var invitation=invite();service.respond(member,iid(invitation),true);
        // Model a rapid rejoin that collides at the database timestamp precision.
        jdbc.update("UPDATE shared_group_member SET joined_at=? WHERE group_id=? AND user_id=?",joinedAt,id,member);
        assertEquals("cancelled",disconnects.decide(owner,id,old,true).get("status"));
        assertNotNull(service.detail(member,id));
        String request=disconnectRequest(id);
        saveRaw(outsider,0,document("other","dinner",90000));
        jdbc.update("UPDATE shared_group SET owner_user_id=? WHERE id=?",outsider,id);
        assertThrows(ResponseStatusException.class,()->disconnects.decide(owner,id,request,true));
        assertEquals("approved",disconnects.decide(outsider,id,request,true).get("status"));
    }

    @Test void concurrentDisconnectRequestsAndDecisionsAreIdempotent() throws Exception {
        String id=joinedGroup();
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(4)) {
            var start=new java.util.concurrent.CountDownLatch(1);
            var jobs=new ArrayList<java.util.concurrent.Future<String>>();
            for(int i=0;i<4;i++)jobs.add(pool.submit(()->{start.await();return disconnectRequest(id);}));
            start.countDown();var ids=new HashSet<String>();for(var job:jobs)ids.add(job.get());assertEquals(1,ids.size());
            String request=ids.iterator().next();
            var approve=pool.submit(()->disconnects.decide(owner,id,request,true));
            var reject=pool.submit(()->disconnects.decide(owner,id,request,false));
            assertEquals(approve.get().get("status"),reject.get().get("status"));
            assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM group_disconnect_request WHERE group_id=?",Integer.class,id));
            assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND kind='disconnect_resolved'",Integer.class,member));
        }
    }

    @Test void voluntaryLeaveCancelsRequestsBeforeTheSameAccountCanRejoin() {
        String group=joinedGroup(),request=disconnectRequest(group);
        var membership=new GroupMembershipService(jdbc,mapper,service,notifications,new AccountDataRepository(jdbc,mapper,event->{}));
        new org.springframework.transaction.support.TransactionTemplate(transactions).executeWithoutResult(status->membership.leave(member,group));
        assertEquals("cancelled",jdbc.queryForObject("SELECT status FROM group_disconnect_request WHERE id=?",String.class,request));
        assertEquals(1,membership.archives(member).size());
        var invitation=invite();service.respond(member,iid(invitation),true);
        assertEquals("cancelled",disconnects.decide(owner,group,request,true).get("status"));
        assertNotNull(service.detail(member,group));
    }

    @Test void failedApprovalRollsBackMembershipAndRequestState() {
        String id=joinedGroup(),request=disconnectRequest(id);
        var failed=mock(GroupNotifications.class);
        doThrow(new IllegalStateException("test failure")).when(failed).disconnectResolved(eq(member),eq(id),any(),eq(true));
        var serviceWithFailure=transactional(new GroupDisconnectService(new GroupDisconnectRepository(jdbc),service,failed));
        assertThrows(IllegalStateException.class,()->serviceWithFailure.decide(owner,id,request,true));
        assertNotNull(service.detail(member,id));
        assertEquals("pending",jdbc.queryForObject("SELECT status FROM group_disconnect_request WHERE id=?",String.class,request));
    }

    @Test void ownerHttpSaveImmediatelyNotifiesMemberStreamAndConflictDoesNotNotify() throws Exception {
        var invitation=invite();String id=gid(invitation);service.respond(member,iid(invitation),true);
        var auth=mock(AuthService.class);
        when(auth.me("Bearer owner")).thenReturn(Map.of("id",owner));
        when(auth.me("Bearer member")).thenReturn(Map.of("id",member));
        try(var context=new org.springframework.context.annotation.AnnotationConfigApplicationContext()) {
            context.register(StreamEvents.class);
            context.registerBean(org.springframework.transaction.PlatformTransactionManager.class,()->transactions);
            context.registerBean(AuthService.class,()->auth);
            context.registerBean(SharedGroupService.class,()->service);
            context.registerBean(GroupChangeStream.class,()->new GroupChangeStream(auth,service));
            context.refresh();
            var streams=context.getBean(GroupChangeStream.class);
            var account=transactional(new AccountDataService(jdbc,mapper,auth,service,new AccountDataRepository(jdbc,mapper,context)));
            mvc=MockMvcBuilders.standaloneSetup(new GroupChangesController(auth,service,streams),new AccountDataController(account)).build();
            var connection=mvc.perform(get("/api/shared-groups/"+id+"/events").header("Authorization","Bearer member"))
                .andExpect(status().isOk()).andExpect(request().asyncStarted()).andReturn();
            String original=service.changeSnapshot(member,id).version();
            assertTrue(connection.getResponse().getContentAsString().contains(original));
            saveDocument(0,document("private-friend","dinner",120000)).andExpect(status().isOk());
            String updated=service.detail(member,id).path("sharing").path("version").asText();
            assertNotEquals(original,updated);
            assertTrue(connection.getResponse().getContentAsString().contains(updated));
            String sent=connection.getResponse().getContentAsString();
            saveDocument(0,document("private-friend","dinner",130000)).andExpect(status().isConflict());
            assertEquals(sent,connection.getResponse().getContentAsString());
            assertFalse(sent.contains("private-friend"));assertFalse(sent.contains("expenses"));
            mvc.perform(get("/api/shared-groups/"+id+"/version").header("Authorization","Bearer member"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(updated));
        }
    }

    @Test void memberVersionsTrackOnlyTheSharedGroupAndRequireCurrentMembership() {
        var invitation=invite();String id=gid(invitation);
        service.respond(member,iid(invitation),true);
        String before=service.changeSnapshot(member,id).version();
        assertEquals(before,service.detail(member,id).path("sharing").path("version").asText());
        assertTrue(before.matches("[a-f0-9]{64}"));
        saveRaw(owner,1,document("changed-private-friend","dinner",90000));
        assertEquals(before,service.changeSnapshot(member,id).version());
        saveRaw(owner,2,document("changed-private-friend","dinner",100000));
        assertNotEquals(before,service.changeSnapshot(member,id).version());
        assertThrows(ResponseStatusException.class,()->service.changeSnapshot(outsider,id));
        service.removeMember(owner,id,member);
        assertThrows(ResponseStatusException.class,()->service.changeSnapshot(member,id));
    }

    void closeFixture() {
        var data = document("private-friend", "dinner", 90000);
        ((tools.jackson.databind.node.ObjectNode) data.path("events").get(0)).put("closed", true);
        saveRaw(owner, 1, data);
    }

    private tools.jackson.databind.node.ObjectNode expenseEvent(JsonNode data, int amount) {
        var event = (tools.jackson.databind.node.ObjectNode) data.path("events").get(0);
        event.set("expenses", mapper.valueToTree(List.of(Map.of("id", "meal", "name", "식사", "date", "2026-12-01", "amount", amount, "payer", "a",
            "items", List.of(Map.of("amount", amount, "mode", "equal", "people", List.of("a", "b")))))));
        return event;
    }

    private org.springframework.test.web.servlet.ResultActions saveDocument(long revision, JsonNode data) throws Exception {
        return mvc.perform(post("/api/account-data").header("Authorization", "Bearer owner").contentType("application/json")
            .content(mapper.writeValueAsString(Map.of("expectedRevision", revision, "data", data))));
    }

    private List<String> notificationKinds(String user) {
        return jdbc.queryForList("SELECT kind FROM account_notification WHERE user_id=? ORDER BY created_at,sequence_id", String.class, user);
    }

    @Test void travelCurrencyIsLockedAndHistoricalMixedExpensesKeepTheirCurrency() throws Exception {
        var data = document("friend", "dinner", 10000);
        var event = expenseEvent(data, 10000).put("type", "여행").put("travelCurrency", "JPY");
        saveRaw(owner, 1, data);
        event.put("travelCurrency", "USD");
        saveDocument(1, data).andExpect(status().isConflict());
        event.put("travelCurrency", "JPY");

        var expenses = (tools.jackson.databind.node.ArrayNode) event.path("expenses");
        var original = (tools.jackson.databind.node.ObjectNode) expenses.get(0);
        original.putObject("foreignPayment").put("currency", "JPY");
        saveDocument(1, data).andExpect(status().isConflict());
        original.remove("foreignPayment");
        original.put("name", "기존 원화 지출");
        var added = original.deepCopy().put("id", "second");
        expenses.add(added);
        saveDocument(1, data).andExpect(status().isConflict());
        added.putObject("foreignPayment").put("currency", "USD");
        saveDocument(1, data).andExpect(status().isConflict());
        added.putObject("foreignPayment").put("currency", "JPY");
        saveDocument(1, data).andExpect(status().isOk());
    }

    @Test void notificationsFollowRequestsAndPaymentsAndFinalizationStillAllowsJoining() throws Exception {
        var data = document("friend", "dinner", 10000);
        var event = expenseEvent(data, 10000);
        saveRaw(owner, 1, data);
        var invite = invite();
        assertEquals(List.of("invitation"), notificationKinds(member));
        assertTrue(notificationKinds(outsider).isEmpty());
        service.respond(member, iid(invite), true);
        assertEquals(List.of("member_joined"), notificationKinds(owner));

        event.put("interimSettlementRequested", true);
        saveDocument(1, data).andExpect(status().isOk());
        expenseEvent(data, 12000);
        saveDocument(2, data).andExpect(status().isOk());
        event.put("closed", true);
        saveDocument(3, data).andExpect(status().isOk());
        assertEquals(List.of("invitation", "interim_requested", "interim_changed", "final_requested"), notificationKinds(member));

        event.put("settlementFinalized", true);
        saveDocument(4, data).andExpect(status().isConflict());
        event.remove("settlementFinalized");
        var payment = mapper.createObjectNode().put("id", "payment-one").put("from", "b").put("to", "a").put("amount", 6000).put("voided", false);
        var payments = event.putArray("payments");
        payments.add(payment);
        event.put("settlementFinalized", true);
        saveDocument(4, data).andExpect(status().isConflict());
        event.remove("settlementFinalized");
        saveDocument(4, data).andExpect(status().isOk());
        payment.put("voided", true);
        saveDocument(5, data).andExpect(status().isOk());
        payments.add(payment.deepCopy().put("id", "payment-two").put("voided", false));
        saveDocument(6, data).andExpect(status().isOk());
        String token = (String) service.issueJoinLink(owner, "dinner", "a", List.of("c")).get("token");
        event.put("settlementFinalized", true);
        saveDocument(7, data).andExpect(status().isOk());
        assertEquals(List.of("invitation", "interim_requested", "interim_changed", "final_requested", "payment_confirmed", "payment_voided", "payment_confirmed", "settlement_finalized"), notificationKinds(member));
        assertEquals(List.of("member_joined", "ready_to_finalize", "ready_to_finalize", "settlement_finalized"), notificationKinds(owner));

        ((tools.jackson.databind.node.ObjectNode) payments.get(1)).put("voided", true);
        saveDocument(8, data).andExpect(status().isConflict());
        ((tools.jackson.databind.node.ObjectNode) payments.get(1)).put("voided", false);
        event.remove("settlementFinalized");
        saveDocument(8, data).andExpect(status().isConflict());
        ((tools.jackson.databind.node.ArrayNode) data.path("events")).remove(0);
        saveDocument(8, data).andExpect(status().isConflict());
        assertEquals("shared:" + gid(invite), service.claimJoinLink(outsider, token, "c").get("eventId"));
        assertTrue(service.detail(outsider, gid(invite)).path("settlementFinalized").asBoolean());
        assertFalse(service.detail(outsider, gid(invite)).path("payments").get(1).path("voided").asBoolean());
        assertTrue(SettlementCalculation.transfers(service.detail(outsider, gid(invite))).isEmpty());
    }

    @Test void emptySharedGroupDeletionRevokesMembersInvitationsLinksAndRelatedNotifications() throws Exception {
        var data=document("friend","dinner",10000);
        var event=(tools.jackson.databind.node.ObjectNode)data.path("events").get(0);
        event.putArray("expenses");event.put("closed",true);
        saveRaw(owner,1,data);
        var invitation=invite();String id=gid(invitation);service.respond(member,iid(invitation),true);
        String token=(String)service.issueJoinLink(owner,"dinner","a",List.of("c")).get("token");
        var next=data.deepCopy();((tools.jackson.databind.node.ArrayNode)next.path("events")).remove(0);
        saveDocument(1,next).andExpect(status().isOk());
        for(String table:List.of("shared_group_member","group_invitation","group_join_link","group_join_link_slot","settlement_reminder"))
            assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM "+table+" WHERE group_id=?",Integer.class,id),table);
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group WHERE id=?",Integer.class,id));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE event_id=?",Integer.class,"shared:"+id));
        assertEquals("secret",mapper.readTree(jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id=? AND revision=2",String.class,owner)).path("events").get(0).path("id").asText());
        assertEquals(HttpStatus.NOT_FOUND,assertThrows(ResponseStatusException.class,()->service.detail(member,id)).getStatusCode());
        assertThrows(ResponseStatusException.class,()->service.claimJoinLink(outsider,token,"c"));
    }

    @Test void deletingGroupWithExpensesPaymentsFinancialHistoryOrFinalizationIsRejected() throws Exception {
        for(String kind:List.of("expenses","payments","history","finalized")) {
            var data=document("friend","dinner",10000);
            var event=(tools.jackson.databind.node.ObjectNode)data.path("events").get(0);
            var original=event.path("expenses").deepCopy();
            if(!kind.equals("expenses"))event.putArray("expenses");
            if(kind.equals("payments"))event.putArray("payments").add(mapper.createObjectNode().put("id","paid").put("from","b").put("to","a").put("amount",1000));
            if(kind.equals("history"))event.putArray("revisions").add(mapper.createObjectNode().set("expenses",original));
            if(kind.equals("finalized"))event.put("closed",true).put("settlementFinalized",true);
            jdbc.update("DELETE FROM account_data WHERE user_id=?",owner);saveRaw(owner,1,data);
            var next=data.deepCopy();((tools.jackson.databind.node.ArrayNode)next.path("events")).remove(0);
            saveDocument(1,next).andExpect(status().isConflict());
            assertEquals(1,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Integer.class,owner));
        }
    }

    @Test void emptySharedDeletionRollsBackIfAnotherEventFailsValidation() throws Exception {
        var data=document("friend","dinner",10000);((tools.jackson.databind.node.ObjectNode)data.path("events").get(0)).putArray("expenses");saveRaw(owner,1,data);
        var invitation=invite();String id=gid(invitation);service.respond(member,iid(invitation),true);
        var next=data.deepCopy();((tools.jackson.databind.node.ArrayNode)next.path("events")).remove(0);
        ((tools.jackson.databind.node.ObjectNode)next.path("events").get(0)).putArray("payments").add(mapper.createObjectNode().put("id","invalid").put("amount",-1));
        saveDocument(1,next).andExpect(status().isBadRequest());
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group WHERE id=?",Integer.class,id));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE group_id=?",Integer.class,id));
        assertNotNull(service.detail(member,id));
    }

    @Test void overdueRemindersAreConsolidatedAndReadActionsAreAccountScoped() throws Exception {
        var data = document("friend", "dinner", 10000);
        var event = expenseEvent(data, 10000);
        event.put("closed", true);
        event.putArray("revisions").addObject().put("at", java.time.Instant.now().minus(4, java.time.temporal.ChronoUnit.DAYS).toString());
        ((tools.jackson.databind.node.ArrayNode) data.path("events")).add(event.deepCopy().put("id", "second"));
        saveRaw(owner, 1, data);
        var first = invite();
        var second = service.invite(owner, "second", "a", "b", member);
        for (var invite : List.of(first, second)) service.respond(member, iid(invite), true);
        jdbc.update("UPDATE shared_group_member SET joined_at='2000-01-01'");
        jdbc.update("UPDATE settlement_reminder SET next_at='2000-01-01'");
        notifications.sendDueReminders();
        notifications.sendDueReminders();
        assertEquals(1, Collections.frequency(notificationKinds(member), "settlement_reminder"));
        assertTrue(notificationKinds(outsider).isEmpty());
        String id = jdbc.queryForObject("SELECT id FROM account_notification WHERE kind='settlement_reminder'", String.class);
        mvc.perform(get("/api/notifications").header("Authorization", "Bearer member"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].body").value("아직 보낼 돈이 있는 모임 2건을 확인해 주세요."));
        String read = mapper.writeValueAsString(Map.of("id", id));
        mvc.perform(post("/api/notifications/read").header("Authorization", "Bearer outsider").contentType("application/json").content(read)).andExpect(status().isOk());
        assertNull(jdbc.queryForObject("SELECT read_at FROM account_notification WHERE id=?", java.sql.Timestamp.class, id));
        mvc.perform(post("/api/notifications/read").header("Authorization", "Bearer member").contentType("application/json").content(read)).andExpect(status().isOk());
        assertNotNull(jdbc.queryForObject("SELECT read_at FROM account_notification WHERE id=?", java.sql.Timestamp.class, id));
        mvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
    }

    @Test void pushQueueUsesOnlyRegisteredSessionsAndIsClearedAtLogout() {
        var push = transactional(new NotificationPush(jdbc, mapper, true, ""));
        var session = "f".repeat(64);
        jdbc.update("INSERT INTO auth_session VALUES (?,?,'2099-01-01')", session, member);
        push.configure(session, true, "ExpoPushToken[test-token]");
        assertTrue(push.registered(session));
        invite();
        String id = jdbc.queryForObject("SELECT id FROM account_notification WHERE user_id=?", String.class, member);
        push.enqueue(id, owner, ServiceValues.now());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notification_push", Integer.class));
        push.enqueue(id, member, ServiceValues.now());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM notification_push", Integer.class));
        jdbc.update("DELETE FROM auth_session WHERE token_hash=?", session);
        assertFalse(push.registered(session));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notification_push", Integer.class));
    }

    @Test void ownerCanReceiveAnOverdueReminderForAnExistingPrivateGroup() throws Exception {
        var data = document("friend", "dinner", 10000);
        var event = expenseEvent(data, 10000);
        ((tools.jackson.databind.node.ObjectNode) event.path("expenses").get(0)).put("payer", "b");
        event.putObject("spendingMember").put("userId", owner).put("memberId", "a");
        event.put("closed", true);
        event.putArray("revisions").addObject().put("at", java.time.Instant.now().minus(8, java.time.temporal.ChronoUnit.DAYS).toString());
        saveRaw(owner, 1, data);
        mvc.perform(get("/api/account-data").header("Authorization", "Bearer owner")).andExpect(status().isOk());
        notifications.sendDueReminders();
        notifications.sendDueReminders();
        assertEquals(List.of("settlement_reminder"), notificationKinds(owner));
        assertTrue(notificationKinds(member).isEmpty());
        assertEquals("dinner", jdbc.queryForObject("SELECT event_id FROM account_notification WHERE user_id=?", String.class, owner));
    }

    @Test void closedGroupLinkShowsOnlySelectedGuestNamesUntilSignedInAccountClaimsSeat() throws Exception {
        closeFixture();
        var response = mvc.perform(post("/api/shared-groups/join-links").header("Authorization", "Bearer owner")
            .contentType("application/json").content(mapper.writeValueAsString(Map.of("eventId", "dinner", "ownerMemberId", "a", "memberIds", List.of("b")))))
            .andExpect(status().isOk()).andReturn().getResponse();
        String token = mapper.readTree(response.getContentAsByteArray()).path("token").asText();
        String groupId = jdbc.queryForObject("SELECT group_id FROM group_join_link", String.class);
        assertNotEquals(token, jdbc.queryForObject("SELECT token_hash FROM group_join_link", String.class));
        String preview = mapper.writeValueAsString(Map.of("token", token));
        mvc.perform(post("/api/shared-groups/join-links/preview").contentType("application/json").content(preview))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/shared-groups/join-links/preview").header("Authorization", "Bearer member")
            .contentType("application/json").content(preview))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("dinner"))
            .andExpect(jsonPath("$.members.length()").value(1)).andExpect(jsonPath("$.members[0].id").value("b"))
            .andExpect(jsonPath("$.expenses").doesNotExist()).andExpect(jsonPath("$.payments").doesNotExist());
        mvc.perform(get("/api/shared-groups/" + groupId).header("Authorization", "Bearer member")).andExpect(status().isNotFound());
        for (String seat : List.of("a", "c"))
            assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(member, token, seat));
        String claim = mapper.writeValueAsString(Map.of("token", token, "memberId", "b"));
        mvc.perform(post("/api/shared-groups/join-links/claim").header("Authorization", "Bearer member")
            .contentType("application/json").content(claim)).andExpect(status().isOk())
            .andExpect(jsonPath("$.eventId").value("shared:" + groupId));
        assertEquals(90000, service.detail(member, groupId).path("expenses").get(0).path("amount").asInt());
        assertEquals("b", service.detail(member, groupId).path("sharing").path("memberId").asText());
        assertTrue(service.detail(member, groupId).path("readOnly").asBoolean());
        assertEquals("shared:" + groupId, service.claimJoinLink(member, token, "b").get("eventId"));
        assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(outsider, token, "b"));
        service.removeMember(owner, groupId, member);
        assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(member, token, "b"));
        assertThrows(ResponseStatusException.class, () -> service.detail(member, groupId));
    }

    @Test void onlyOwnerCanIssueOrRevokeClosedGroupLinkAndNewLinksReplaceOldOnes() {
        assertThrows(ResponseStatusException.class, () -> service.issueJoinLink(owner, "dinner", "a", List.of("b")));
        closeFixture();
        assertThrows(ResponseStatusException.class, () -> service.issueJoinLink(outsider, "dinner", "a", List.of("b")));
        assertThrows(ResponseStatusException.class, () -> service.issueJoinLink(owner, "dinner", "a", List.of("a")));
        var invitation = invite();
        assertThrows(ResponseStatusException.class, () -> service.issueJoinLink(owner, "dinner", "a", List.of("b")));
        String first = (String) service.issueJoinLink(owner, "dinner", "a", List.of("c")).get("token");
        assertEquals(true, service.previewJoinLink(member, first).get("pendingInvite"));
        assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(member, first, "c"));
        service.revokeJoinLink(outsider, "dinner");
        assertEquals("dinner", service.previewJoinLink(outsider, first).get("name"));
        String second = (String) service.issueJoinLink(owner, "dinner", "a", List.of("c")).get("token");
        assertNotEquals(first, second);
        assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(outsider, first, "c"));
        jdbc.update("UPDATE group_join_link SET expires_at='2000-01-01' WHERE group_id=?", gid(invitation));
        assertThrows(ResponseStatusException.class, () -> service.previewJoinLink(outsider, second));
        String last = (String) service.issueJoinLink(owner, "dinner", "a", List.of("c")).get("token");
        service.revokeJoinLink(owner, "dinner");
        assertThrows(ResponseStatusException.class, () -> service.claimJoinLink(outsider, last, "c"));
    }

    @Test void concurrentClaimsCanLinkOnlyOneAccountToTheSameGuestSeat() throws Exception {
        closeFixture();
        String token = (String) service.issueJoinLink(owner, "dinner", "a", List.of("b")).get("token");
        var start = new java.util.concurrent.CountDownLatch(1);
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var results = new ArrayList<java.util.concurrent.Future<Boolean>>();
            for (String user : List.of(member, outsider)) results.add(pool.submit(() -> {
                start.await();
                try { service.claimJoinLink(user, token, "b"); return true; }
                catch (ResponseStatusException error) { assertEquals(HttpStatus.CONFLICT, error.getStatusCode()); return false; }
            }));
            start.countDown();
            assertNotEquals(results.get(0).get(10, java.util.concurrent.TimeUnit.SECONDS),
                results.get(1).get(10, java.util.concurrent.TimeUnit.SECONDS));
        }
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE member_id='b'", Integer.class));
    }

    @Test void batchListKeepsOwnersMembersInvitationsAndLatestDocumentsSeparate() {
        String ownerFriendship = UUID.randomUUID().toString();
        String otherFriendship = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO member_friendship VALUES (?,?,?,?,'accepted')",
            ownerFriendship, member, owner, member);
        jdbc.update("INSERT INTO member_friendship VALUES (?,?,?,?,'accepted')",
            otherFriendship, member, outsider, member);

        String first = joinedGroup();
        var latest = (tools.jackson.databind.node.ObjectNode)
            document("private-batch-friend", "dinner", 120000);
        var pendingEvent = latest.path("events").get(0).deepCopy();
        ((tools.jackson.databind.node.ObjectNode) pendingEvent)
            .put("id", "pending").put("name", "pending-group");
        ((tools.jackson.databind.node.ArrayNode) latest.path("events")).add(pendingEvent);
        saveRaw(owner, 1, latest);
        var pending = service.invite(owner, "pending", "a", "b", member);

        // Different owners can use the same event ID in their private documents.
        saveRaw(outsider, 0, document("other-private-friend", "dinner", 60000));
        var other = service.invite(outsider, "dinner", "a", "b", member);
        service.respond(member, iid(other), true);
        String second = gid(other);

        var owned = service.invite(member, "own-dinner", "a", "b", owner);
        jdbc.update("UPDATE group_invitation SET expires_at='2000-01-01' WHERE id=?", iid(owned));

        var listed = mapper.valueToTree(service.list(member));
        assertEquals(1, listed.path("owned").size());
        assertEquals(2, listed.path("joined").size());
        assertEquals(1, listed.path("invitations").size());
        assertEquals(iid(pending), listed.path("invitations").get(0).path("id").asText());
        assertEquals("expired", listed.path("owned").get(0).path("invitations").get(0).path("status").asText());
        assertTrue(listed.path("owned").get(0).path("members").isEmpty());

        var byId = new HashMap<String, JsonNode>();
        for (var value : listed.path("joined")) byId.put(value.path("sharing").path("id").asText(), value);
        assertEquals(service.detail(member, first), byId.get(first));
        assertEquals(service.detail(member, second), byId.get(second));
        assertEquals(120000, byId.get(first).path("expenses").get(0).path("amount").asInt());
        assertEquals(60000, byId.get(second).path("expenses").get(0).path("amount").asInt());
        assertEquals(mapper.valueToTree(Map.of("member:" + ownerFriendship, "a")),
            byId.get(first).path("sharing").path("friendMemberIds"));
        assertEquals(mapper.valueToTree(Map.of("member:" + otherFriendship, "a")),
            byId.get(second).path("sharing").path("friendMemberIds"));
        for (String hidden : List.of("private-batch-friend", "other-private-friend",
                "unrelated-secret", "member-private", "총무의 비공개 성명")) {
            assertFalse(listed.toString().contains(hidden));
        }

        jdbc.update("UPDATE member_friendship SET status='pending' WHERE id=?", ownerFriendship);
        var refreshed = mapper.valueToTree(service.list(member));
        for (var value : refreshed.path("joined")) {
            if (value.path("sharing").path("id").asText().equals(first)) {
                assertTrue(value.path("sharing").path("friendMemberIds").isEmpty());
            }
        }
        service.removeMember(outsider, second, member);
        assertEquals(1, mapper.valueToTree(service.list(member)).path("joined").size());

        var empty = mapper.valueToTree(service.list("no-groups"));
        assertTrue(empty.path("owned").isEmpty());
        assertTrue(empty.path("joined").isEmpty());
        assertTrue(empty.path("invitations").isEmpty());
    }

    @Test void invitationAcceptanceLinksExistingGuestAndShowsOnlyThatGroup() throws Exception {
        var invitation=invite();String id=gid(invitation);
        var inbox=mapper.valueToTree(service.list(member));
        assertEquals(1,inbox.path("invitations").size());assertEquals("비회원 이름",inbox.path("invitations").get(0).path("memberName").asText());
        assertEquals(0,inbox.path("joined").size());assertFalse(inbox.toString().contains("90000"));
        mvc.perform(get("/api/shared-groups/"+id).header("Authorization","Bearer member")).andExpect(status().isNotFound());
        mvc.perform(post("/api/shared-groups/invitations/"+iid(invitation)+"/accept").header("Authorization","Bearer member")).andExpect(status().isOk());
        var joined=mapper.valueToTree(service.list(member)).path("joined").get(0);
        assertEquals("shared:"+id,joined.path("id").asText());assertTrue(joined.path("readOnly").asBoolean());
        assertEquals("member",joined.path("sharing").path("role").asText());assertEquals("b",joined.path("sharing").path("memberId").asText());
        assertEquals("a", joined.path("sharing").path("ownerMemberId").asText());
        assertEquals(mapper.valueToTree(List.of("b")), joined.path("sharing").path("connectedMemberIds"));
        assertEquals(3,joined.path("people").size());assertEquals(90000,joined.path("expenses").get(0).path("amount").asInt());
        assertFalse(joined.toString().contains("private-friend"));assertFalse(joined.toString().contains("unrelated-secret"));
        assertFalse(joined.toString().contains("@example.test"));
        assertFalse(joined.toString().contains("총무의 비공개 성명"));assertFalse(joined.has("fullName"));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE group_id=?",Integer.class,id));
        service.respond(member,iid(invitation),true); // Idempotent acceptance doesn't duplicate membership.
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE group_id=?",Integer.class,id));
    }
    @Test void unrelatedOrAnonymousAccountsCannotInspectRespondInviteRevokeOrRemove() throws Exception {
        var invitation=invite();String id=gid(invitation),inviteId=iid(invitation);
        mvc.perform(get("/api/shared-groups")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/shared-groups/"+id).header("Authorization","Bearer outsider")).andExpect(status().isNotFound());
        mvc.perform(post("/api/shared-groups/invitations/"+inviteId+"/accept").header("Authorization","Bearer outsider")).andExpect(status().isNotFound());
        mvc.perform(post("/api/shared-groups/"+id+"/invitations/"+inviteId+"/revoke").header("Authorization","Bearer member")).andExpect(status().isForbidden());
        mvc.perform(post("/api/shared-groups/"+id+"/members/"+member+"/remove").header("Authorization","Bearer outsider")).andExpect(status().isForbidden());
        var fake=Map.of("eventId","dinner","ownerMemberId","a","memberId","b","recipientId",outsider,"ownerUserId",owner);
        mvc.perform(post("/api/shared-groups/invitations").header("Authorization","Bearer member").contentType("application/json").content(mapper.writeValueAsString(fake))).andExpect(status().isNotFound());
        assertEquals(0,mapper.valueToTree(service.list(outsider)).path("invitations").size());
    }
    @Test void memberCannotMutateCanonicalDataByForgingOwnerOrEditingItsOwnAccount() throws Exception {
        var invitation=invite();String id=gid(invitation);service.respond(member,iid(invitation),true);
        String original=mapper.writeValueAsString(service.detail(member,id));
        for(String method:List.of("POST","PUT","PATCH","DELETE")) {
            mvc.perform(request(org.springframework.http.HttpMethod.valueOf(method),"/api/shared-groups/"+id).header("Authorization","Bearer member").contentType("application/json").content("{\"role\":\"owner\",\"expenses\":[]}" )).andExpect(status().isMethodNotAllowed());
        }
        String fake=mapper.writeValueAsString(Map.of("expectedRevision",0,"data",document("fake","dinner",1)));
        mvc.perform(post("/api/account-data?userId="+owner).header("Authorization","Bearer member").contentType("application/json").content(fake)).andExpect(status().isOk());
        assertEquals(original,mapper.writeValueAsString(service.detail(member,id)));
        assertEquals(1,mapper.valueToTree(service.list(member)).path("joined").size());
        mvc.perform(post("/api/shared-groups/"+id+"/members/"+member+"/remove").header("Authorization","Bearer member")).andExpect(status().isForbidden());
    }
    @Test void ownerEditsAreVisibleWithoutCopyingMemberDataAndLinkedSlotsCannotDisappear() throws Exception {
        var invitation=invite();String id=gid(invitation);service.respond(member,iid(invitation),true);
        var next=document("private-friend","dinner",120000);
        mvc.perform(post("/api/account-data").header("Authorization","Bearer owner").contentType("application/json").content(mapper.writeValueAsString(Map.of("expectedRevision",0,"data",next)))).andExpect(status().isOk());
        assertEquals(120000,service.detail(member,id).path("expenses").get(0).path("amount").asInt());
        assertEquals(0,jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id=?",Integer.class,member));
        var deleted=mapper.valueToTree(Map.of("friends",List.of(),"groups",List.of(),"events",List.of()));
        mvc.perform(post("/api/account-data").header("Authorization","Bearer owner").contentType("application/json").content(mapper.writeValueAsString(Map.of("expectedRevision",1,"data",deleted)))).andExpect(status().isConflict());
        var removed=next.deepCopy();((tools.jackson.databind.node.ArrayNode)removed.path("events").get(0).path("people")).remove(1);
        mvc.perform(post("/api/account-data").header("Authorization","Bearer owner").contentType("application/json").content(mapper.writeValueAsString(Map.of("expectedRevision",1,"data",removed)))).andExpect(status().isConflict());
        assertEquals(120000,service.detail(member,id).path("expenses").get(0).path("amount").asInt());
    }
    @Test void expiryDeclineRevocationAndRemovalDoNotChangeGuestAllocations() throws Exception {
        var invitation=invite();String id=gid(invitation);String original=mapper.writeValueAsString(service.detail(owner,id));
        jdbc.update("UPDATE group_invitation SET expires_at='2000-01-01' WHERE id=?",iid(invitation));
        assertEquals(0,mapper.valueToTree(service.list(member)).path("invitations").size());
        assertThrows(ResponseStatusException.class,()->service.respond(member,iid(invitation),true));
        var declined=invite();service.respond(member,iid(declined),false);
        assertThrows(ResponseStatusException.class,()->service.respond(member,iid(declined),true));
        var revoked=invite();service.revoke(owner,id,iid(revoked));
        assertThrows(ResponseStatusException.class,()->service.respond(member,iid(revoked),true));
        var accepted=invite();service.respond(member,iid(accepted),true);
        service.removeMember(owner,id,member);
        assertThrows(ResponseStatusException.class,()->service.detail(member,id));
        assertThrows(ResponseStatusException.class,()->service.respond(member,iid(accepted),true));
        assertEquals(0,mapper.valueToTree(service.list(member)).path("joined").size());
        assertEquals(original,mapper.writeValueAsString(service.detail(owner,id)));
    }
    @Test void accountCodeTargetsExactMemberAndGuestsStayUsableWithoutRegistration() {
        assertThrows(ResponseStatusException.class,()->service.invite(owner,"dinner","a","b","nonexistent-account"));
        var first=service.invite(owner,"dinner","a","b",outsider);
        var second=service.invite(owner,"dinner","a","b",member);
        assertThrows(ResponseStatusException.class,()->service.respond(member,iid(first),true));
        service.respond(member,iid(second),true);
        assertThrows(ResponseStatusException.class,()->service.invite(owner,"dinner","a","c",member));
        jdbc.update("INSERT INTO `user`(id,nickname) VALUES ('later','새 회원')");jdbc.update("INSERT INTO local_account VALUES ('later','later@example.test')");
        var later=service.invite(owner,"dinner","a","c","later");
        service.respond("later",iid(later),true);
        assertEquals("c",service.detail("later",gid(later)).path("sharing").path("memberId").asText());
        var sharing = service.detail(member, gid(later)).path("sharing");
        assertEquals(mapper.valueToTree(List.of("b", "c")), sharing.path("connectedMemberIds"));
        assertFalse(sharing.has("members"));
        assertFalse(sharing.has("invitations"));
        service.removeMember(owner, gid(later), "later");
        assertEquals(mapper.valueToTree(List.of("b")), service.detail(member, gid(later)).path("sharing").path("connectedMemberIds"));
    }
    @Test void sharedViewsMapOnlyTheViewersAcceptedFriendsToTheirActualSeats() {
        String ownerFriendship = UUID.randomUUID().toString(), otherFriendship = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO member_friendship VALUES (?,?,?,?,'accepted')", ownerFriendship, member, owner, member);
        jdbc.update("INSERT INTO member_friendship VALUES (?,?,?,?,'pending')", otherFriendship, member, outsider, member);
        var invitation = invite();
        String groupId = gid(invitation);
        service.respond(member, iid(invitation), true);
        var other = service.invite(owner, "dinner", "a", "c", outsider);
        service.respond(outsider, iid(other), true);

        var expected = Map.of("member:" + ownerFriendship, "a");
        assertEquals(mapper.valueToTree(expected), service.detail(member, groupId).path("sharing").path("friendMemberIds"));
        var listed = mapper.valueToTree(service.list(member)).path("joined").get(0);
        assertEquals(mapper.valueToTree(expected), listed.path("sharing").path("friendMemberIds"));
        assertTrue(service.detail(outsider, groupId).path("sharing").path("friendMemberIds").isEmpty());

        jdbc.update("UPDATE member_friendship SET status='accepted' WHERE id=?", otherFriendship);
        assertEquals(mapper.valueToTree(Map.of("member:" + ownerFriendship, "a", "member:" + otherFriendship, "c")),
            service.detail(member, groupId).path("sharing").path("friendMemberIds"));
        assertEquals(mapper.valueToTree(Map.of("member:" + otherFriendship, "b")),
            service.detail(outsider, groupId).path("sharing").path("friendMemberIds"));

        service.removeMember(owner, groupId, outsider);
        assertEquals(mapper.valueToTree(expected), service.detail(member, groupId).path("sharing").path("friendMemberIds"));
        jdbc.update("DELETE FROM member_friendship WHERE id=?", ownerFriendship);
        assertTrue(service.detail(member, groupId).path("sharing").path("friendMemberIds").isEmpty());
    }

    @Test void missingIdsSelfInviteAndOwnerSeatAreRejected() {
        for(String[] ids:new String[][]{{null,"a","b"},{"dinner",null,"b"},{"dinner","a",null}})assertThrows(ResponseStatusException.class,()->service.invite(owner,ids[0],ids[1],ids[2],member));
        assertThrows(ResponseStatusException.class,()->service.invite(owner,"dinner","a","b",owner));
        assertThrows(ResponseStatusException.class,()->service.invite(owner,"dinner","a","a",member));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group",Integer.class));
    }
    @Test void concurrentAcceptanceAndRevocationAreSerialized() throws Exception {
        var invitation=invite();String id=gid(invitation),inviteId=iid(invitation);
        var start=new java.util.concurrent.CountDownLatch(1);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var accepted=pool.submit(()->{start.await();try{service.respond(member,inviteId,true);return true;}catch(ResponseStatusException e){assertEquals(HttpStatus.CONFLICT,e.getStatusCode());return false;}});
            var revoked=pool.submit(()->{start.await();try{service.revoke(owner,id,inviteId);return true;}catch(ResponseStatusException e){assertEquals(HttpStatus.CONFLICT,e.getStatusCode());return false;}});
            start.countDown();boolean a=accepted.get(10,java.util.concurrent.TimeUnit.SECONDS),r=revoked.get(10,java.util.concurrent.TimeUnit.SECONDS);
            assertNotEquals(a,r);
            assertEquals(a?1:0,jdbc.queryForObject("SELECT COUNT(*) FROM shared_group_member WHERE group_id=?",Integer.class,id));
            assertEquals(a?"accepted":"revoked",jdbc.queryForObject("SELECT status FROM group_invitation WHERE id=?",String.class,inviteId));
        }
    }
}
