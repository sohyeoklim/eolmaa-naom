package kr.jeongchongmu;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.auth.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Isolated SQL + HTTP authorization tests. No network server or user's MySQL is used. */
class SharedGroupAccessTest {
    JdbcTemplate jdbc;
    SharedGroupService service;
    MockMvc mvc;
    ObjectMapper mapper=new ObjectMapper();
    final String owner="owner",member="member",outsider="outsider";
    @BeforeEach void setup() throws Exception {
        var ds=new DriverManagerDataSource("jdbc:h2:mem:"+UUID.randomUUID()+";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","sa","");
        jdbc=new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE `user`(id CHAR(36) PRIMARY KEY,nickname VARCHAR(50))");
        String identityMigration=Files.readString(Path.of("src/main/resources/db/migration/mysql/V10__user_full_name.sql")).replaceAll("(?m)--.*$", "");
        jdbc.execute(identityMigration);
        jdbc.execute("CREATE TABLE local_account(user_id CHAR(36) PRIMARY KEY,email VARCHAR(254) UNIQUE)");
        jdbc.execute("CREATE TABLE account_data_head(user_id CHAR(36) PRIMARY KEY,revision BIGINT)");
        jdbc.execute("CREATE TABLE account_data(user_id CHAR(36),revision BIGINT,payload LONGTEXT,created_at DATETIME(6),PRIMARY KEY(user_id,revision))");
        String migration=Files.readString(Path.of("src/main/resources/db/migration/mysql/V9__shared_group.sql")).replaceAll("(?m)--.*$", "");
        for(String statement:migration.split(";"))if(!statement.isBlank())jdbc.execute(statement);
        for(String id:List.of(owner,member,outsider)) {
            jdbc.update("INSERT INTO `user`(id,nickname) VALUES (?,?)",id,id);
            jdbc.update("INSERT INTO local_account VALUES (?,?)",id,id+"@example.test");
            jdbc.update("INSERT INTO account_data_head VALUES (?,0)",id);
        }
        assertNull(jdbc.queryForObject("SELECT full_name FROM `user` WHERE id=?",String.class,member));
        jdbc.update("UPDATE `user` SET full_name=? WHERE id=?","총무의 비공개 성명",owner);
        saveRaw(owner,0,document("private-friend","dinner",90000));
        saveRaw(member,0,document("member-private","own-dinner",100));
        var proxy=new ProxyFactory(new SharedGroupService(jdbc,mapper));proxy.setProxyTargetClass(true);
        proxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(ds),new AnnotationTransactionAttributeSource()));
        service=(SharedGroupService)proxy.getProxy();
        var auth=mock(AuthService.class);
        when(auth.me(any())).thenAnswer(invocation->{String header=invocation.getArgument(0);for(String id:List.of(owner,member,outsider))if(("Bearer "+id).equals(header))return Map.of("id",id);throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);});
        mvc=MockMvcBuilders.standaloneSetup(new SharedGroupController(auth,service),new AccountDataController(jdbc,mapper,auth,service)).build();
    }
    JsonNode document(String friend,String id,int amount) {
        return mapper.valueToTree(Map.of("friends",List.of(Map.of("name",friend)),"groups",List.of(),"events",List.of(
            Map.of("id",id,"name",id,"people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","비회원 이름"),Map.of("id","c","name","다른 게스트")),"expenses",List.of(Map.of("id","expense","name","저녁","amount",amount)),"payments",List.of()),
            Map.of("id","secret","name","unrelated-secret","people",List.of(),"expenses",List.of(),"payments",List.of()))));
    }
    void saveRaw(String user,long revision,JsonNode data) {
        jdbc.update("INSERT INTO account_data VALUES (?,?,?,CURRENT_TIMESTAMP)",user,revision,mapper.writeValueAsString(data));
        jdbc.update("UPDATE account_data_head SET revision=? WHERE user_id=?",revision,user);
    }
    Map<String,Object> invite() { return service.invite(owner,"dinner","a","b",member); }
    String gid(Map<String,Object> invitation) { return (String)invitation.get("groupId"); }
    String iid(Map<String,Object> invitation) { return (String)invitation.get("id"); }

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
