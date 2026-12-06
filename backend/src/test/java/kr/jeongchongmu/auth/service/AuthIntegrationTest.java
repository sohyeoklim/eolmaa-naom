package kr.jeongchongmu.auth.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
    "server.address=127.0.0.1",
    "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}",
    "spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}",
    "spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}","spring.data.redis.host=${JEONGCHONGMU_TEST_REDIS_HOST:127.0.0.1}","spring.data.redis.port=${JEONGCHONGMU_TEST_REDIS_PORT}","spring.data.redis.password=","spring.data.redis.database=3"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL", matches="jdbc:mysql:.*")
class AuthIntegrationTest {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final ObjectMapper mapper=new ObjectMapper();
    private final HttpClient client=HttpClient.newHttpClient();

    private HttpResponse<String> request(String method, String path, String body, String token) throws Exception {
        if(path.equals("/api/auth/register"))body=ReleaseConsentFixture.attach(jdbc,body);
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));
        if (token!=null) builder.header("Authorization","Bearer "+token);
        if ("POST".equals(method)) builder.header("Content-Type","application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body));
        else builder.GET();
        return client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
    }

    @Test void localAccountLifecycle() throws Exception {
        String address="auth-"+AuthService.id()+"@example.com";
        assertEquals(400,request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password","short12","nickname","테스터")),null).statusCode());
        for (String invalid : new String[]{"abcdefgh", "12345678", "!!!!1234"})
            assertEquals(400,request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password",invalid,"nickname","테스터")),null).statusCode());
        assertEquals(400,request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password","pass1234","nickname","테스터","gender","invalid")),null).statusCode());
        String register=mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password","pass1234","birthDate","1999-02-28","gender","female"));
        var created=request("POST","/api/auth/register",register,null);
        assertEquals(200,created.statusCode());
        JsonNode createdBody=mapper.readTree(created.body());
        String token=createdBody.path("accessToken").asText();
        String userId=createdBody.path("user").path("id").asText();
        assertEquals("홍길동",createdBody.path("user").path("fullName").asText());
        assertEquals("홍길동",createdBody.path("user").path("nickname").asText());
        assertEquals("홍길동",jdbc.queryForObject("SELECT full_name FROM `user` WHERE id=?",String.class,userId));
        assertEquals("1999-02-28",createdBody.path("user").path("birthDate").asText());
        assertEquals("female",createdBody.path("user").path("gender").asText());
        assertEquals(401,request("POST","/api/auth/me","{\"nickname\":\"다른사람\",\"birthDate\":\"2001-01-01\"}",null).statusCode());
        assertEquals(400,request("POST","/api/auth/me","{\"nickname\":\"테스터\",\"birthDate\":\"1999-02-30\"}",token).statusCode());
        var updated=request("POST","/api/auth/me","{\"fullName\":\"김민수\",\"birthDate\":\"2000-02-29\",\"gender\":\"other\"}",token);
        assertEquals(200,updated.statusCode());
        assertEquals("김민수",mapper.readTree(updated.body()).path("nickname").asText());
        assertEquals("other",mapper.readTree(updated.body()).path("gender").asText());
        assertEquals("other",jdbc.queryForObject("SELECT gender FROM `user` WHERE id=?",String.class,userId));
        assertEquals("김민수",mapper.readTree(updated.body()).path("fullName").asText());
        assertEquals("2000-02-29",mapper.readTree(request("GET","/api/auth/me",null,token).body()).path("birthDate").asText());
        assertEquals(200,request("POST","/api/auth/me","{\"nickname\":\"새 별명\",\"birthDate\":null}",token).statusCode());
        assertTrue(mapper.readTree(request("GET","/api/auth/me",null,token).body()).path("birthDate").isNull());
        assertTrue(mapper.readTree(request("GET","/api/auth/me",null,token).body()).path("gender").isNull());
        assertEquals(64,jdbc.queryForObject("SELECT LENGTH(token_hash) FROM `auth_session` WHERE user_id=?",Integer.class,userId));
        assertNotEquals("pass1234",jdbc.queryForObject("SELECT password_hash FROM `local_account` WHERE user_id=?",String.class,userId));
        assertEquals(409,request("POST","/api/auth/register",register,null).statusCode());
        assertEquals(401,request("POST","/api/auth/login",mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password","wrong")),null).statusCode());
        assertEquals(200,request("POST","/api/auth/login",mapper.writeValueAsString(Map.of("fullName","홍길동","email",address,"password","pass1234")),null).statusCode());
        assertEquals(200,request("GET","/api/auth/me",null,token).statusCode());
        String data = "{\"expectedRevision\":0,\"data\":{\"friends\":[],\"groups\":[],\"events\":[]}}";
        assertEquals(401,request("GET","/api/account-data",null,null).statusCode());
        assertEquals(200,request("POST","/api/account-data",data,token).statusCode());
        assertEquals(409,request("POST","/api/account-data",data,token).statusCode());
        String otherEmail="other-"+AuthService.id()+"@example.com";
        var other=mapper.readTree(request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("fullName","홍길동","email",otherEmail,"password","pass1234","nickname","다른 회원")),null).body());
        String otherToken=other.path("accessToken").asText();
        assertTrue(other.path("user").path("gender").isNull());
        assertEquals(0,mapper.readTree(request("GET","/api/account-data",null,otherToken).body()).path("revision").asInt());
        assertEquals(200,request("POST","/api/account-data",data,otherToken).statusCode());
        assertEquals(1,mapper.readTree(request("GET","/api/account-data",null,token).body()).path("revision").asInt());
        assertEquals(204,request("POST","/api/auth/logout","{}",token).statusCode());
        assertEquals(401,request("GET","/api/auth/me",null,token).statusCode());

    }

    @Test void removedSocialTablesAndRoutesAreUnavailable() throws Exception {
        Integer tables=jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('naver_login_attempts','user_auth_accounts')",Integer.class);
        assertEquals(0,tables);
        assertEquals(404,request("POST","/api/auth/naver/start","{}",null).statusCode());
        assertEquals(404,request("GET","/api/auth/naver/callback?state=unused",null,null).statusCode());
        assertEquals(404,request("POST","/api/auth/naver/complete","{}",null).statusCode());
    }

    @Test void applicationTablesUseSingularNames() {
        var tables=jdbc.queryForList("SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE()",String.class);
        assertTrue(tables.containsAll(List.of("user","local_account","auth_session","account_data_head","account_data",
            "shared_group","shared_group_member","member_friendship","flyway_schema_history")));
        for(String retired:List.of("friend","friend_group","friend_group_member","event","event_member",
                "event_participant","expense","expense_item","expense_share","transfer","settlement_snapshot",
                "account_backup_head","account_backup","backup_history"))assertFalse(tables.contains(retired),retired);
        for (String plural : List.of("users","friends","friend_groups","friend_group_members","events",
                "event_members","event_participants","expenses","expense_items","expense_shares","transfers",
                "settlement_snapshots","local_accounts","auth_sessions","account_backup_heads","account_backups"))
            assertFalse(tables.contains(plural),plural);
    }
}
