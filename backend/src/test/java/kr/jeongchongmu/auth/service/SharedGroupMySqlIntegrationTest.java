package kr.jeongchongmu.auth.service;

import java.net.URI;
import java.net.http.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import static org.junit.jupiter.api.Assertions.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Runs Flyway + real authentication against an explicitly configured disposable MySQL. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
    "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}",
    "spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}",
    "spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}","spring.data.redis.host=${JEONGCHONGMU_TEST_REDIS_HOST:127.0.0.1}","spring.data.redis.port=${JEONGCHONGMU_TEST_REDIS_PORT}","spring.data.redis.password=","spring.data.redis.database=3"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL",matches="jdbc:mysql:.*")
class SharedGroupMySqlIntegrationTest {
    @LocalServerPort int port;
    @org.springframework.beans.factory.annotation.Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    final ObjectMapper mapper=new ObjectMapper();
    final HttpClient client=HttpClient.newHttpClient();
    HttpResponse<String> call(String method,String path,Object body,String token)throws Exception {
        if(path.equals("/api/auth/register"))body=mapper.readTree(ReleaseConsentFixture.attach(jdbc,mapper.writeValueAsString(body)));
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));
        if(token!=null)builder.header("Authorization","Bearer "+token);
        if(method.equals("POST"))builder.header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        return client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
    }
    JsonNode signup()throws Exception {
        var response=call("POST","/api/auth/register",Map.of("fullName","홍길동","email",UUID.randomUUID()+"@example.test","password","sharing1234","nickname","공유 검증"),null);
        assertEquals(200,response.statusCode());return mapper.readTree(response.body());
    }
    Map<String,Object> data(int amount) {
        return Map.of("friends",List.of(Map.of("name","owner-private-friend")),"groups",List.of(),"events",List.of(Map.of("id","group","name","저녁 모임","people",List.of(Map.of("id","a","name","총무"),Map.of("id","b","name","게스트")),"expenses",List.of(Map.of("id","meal","name","저녁","date","2026-12-01","payer","a","amount",amount,"items",List.of(Map.of("mode","equal","amount",amount,"people",List.of("a","b"))))),"payments",List.of()),Map.of("id","private","name","owner-private-group","people",List.of(),"expenses",List.of(),"payments",List.of())));
    }
    @Test void sharedGroupLifecycleWithRealSessionsAndMySqlMigration()throws Exception {
        var a=signup();var b=signup();var c=signup();
        String ta=a.path("accessToken").asText(),tb=b.path("accessToken").asText(),tc=c.path("accessToken").asText(),uid=b.path("user").path("id").asText();
        assertEquals(200,call("POST","/api/account-data",Map.of("expectedRevision",0,"data",data(90000)),ta).statusCode());
        var response=call("POST","/api/shared-groups/invitations",Map.of("eventId","group","ownerMemberId","a","memberId","b","recipientId",uid),ta);
        assertEquals(200,response.statusCode());var invite=mapper.readTree(response.body());String gid=invite.path("groupId").asText(),iid=invite.path("id").asText();
        assertEquals(401,call("GET","/api/shared-groups",null,null).statusCode());
        assertEquals(404,call("GET","/api/shared-groups/"+gid,null,tb).statusCode());
        assertEquals(404,call("POST","/api/shared-groups/invitations/"+iid+"/accept",Map.of(),tc).statusCode());
        assertEquals(200,call("POST","/api/shared-groups/invitations/"+iid+"/accept",Map.of(),tb).statusCode());
        var detail=call("GET","/api/shared-groups/"+gid,null,tb);assertEquals(200,detail.statusCode());
        assertTrue(mapper.readTree(detail.body()).path("readOnly").asBoolean());assertFalse(detail.body().contains("owner-private"));
        assertEquals(405,call("POST","/api/shared-groups/"+gid,Map.of("expenses",List.of()),tb).statusCode());
        assertEquals(200,call("POST","/api/account-data",Map.of("expectedRevision",1,"data",data(120000)),ta).statusCode());
        assertEquals(120000,mapper.readTree(call("GET","/api/shared-groups/"+gid,null,tb).body()).path("expenses").get(0).path("amount").asInt());
        assertEquals(200,call("POST","/api/shared-groups/"+gid+"/members/"+uid+"/remove",Map.of(),ta).statusCode());
        assertEquals(404,call("GET","/api/shared-groups/"+gid,null,tb).statusCode());
        assertEquals(409,call("POST","/api/shared-groups/invitations/"+iid+"/accept",Map.of(),tb).statusCode());
    }
}
