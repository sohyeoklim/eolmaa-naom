package kr.jeongchongmu.auth;

import static org.junit.jupiter.api.Assertions.*;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
    "server.address=127.0.0.1",
    "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}",
    "spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}",
    "spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}",
    "app.dev-token=testing-local-secret-1234567890",
    "app.naver.client-id=test-client",
    "app.naver.client-secret=test-secret",
    "app.naver.redirect-uri=http://127.0.0.1:8080/api/auth/naver/callback"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL", matches="jdbc:mysql:.*")
class AuthIntegrationTest {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final ObjectMapper mapper=new ObjectMapper();
    private final HttpClient client=HttpClient.newHttpClient();

    private HttpResponse<String> request(String method, String path, String body, String token) throws Exception {
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));
        if (token!=null) builder.header("Authorization","Bearer "+token);
        if ("POST".equals(method)) builder.header("Content-Type","application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body));
        else builder.GET();
        return client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
    }

    @Test void localAccountAndSingleUseNaverCompletion() throws Exception {
        String address="auth-"+AuthService.id()+"@example.com";
        assertEquals(400,request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("email",address,"password","short12","nickname","테스터")),null).statusCode());
        String register=mapper.writeValueAsString(Map.of("email",address,"password","pass1234","nickname","테스터","birthDate","1999-02-28"));
        var created=request("POST","/api/auth/register",register,null);
        assertEquals(200,created.statusCode());
        JsonNode createdBody=mapper.readTree(created.body());
        String token=createdBody.path("accessToken").asText();
        String userId=createdBody.path("user").path("id").asText();
        assertEquals("1999-02-28",createdBody.path("user").path("birthDate").asText());
        assertEquals(401,request("POST","/api/auth/me","{\"nickname\":\"다른사람\",\"birthDate\":\"2001-01-01\"}",null).statusCode());
        assertEquals(400,request("POST","/api/auth/me","{\"nickname\":\"테스터\",\"birthDate\":\"1999-02-30\"}",token).statusCode());
        var updated=request("POST","/api/auth/me","{\"nickname\":\"새 별명\",\"birthDate\":\"2000-02-29\"}",token);
        assertEquals(200,updated.statusCode());
        assertEquals("새 별명",mapper.readTree(updated.body()).path("nickname").asText());
        assertEquals("2000-02-29",mapper.readTree(request("GET","/api/auth/me",null,token).body()).path("birthDate").asText());
        assertEquals(200,request("POST","/api/auth/me","{\"nickname\":\"새 별명\",\"birthDate\":null}",token).statusCode());
        assertTrue(mapper.readTree(request("GET","/api/auth/me",null,token).body()).path("birthDate").isNull());
        assertEquals(64,jdbc.queryForObject("SELECT LENGTH(token_hash) FROM auth_sessions WHERE user_id=?",Integer.class,userId));
        assertNotEquals("pass1234",jdbc.queryForObject("SELECT password_hash FROM local_accounts WHERE user_id=?",String.class,userId));
        assertEquals(409,request("POST","/api/auth/register",register,null).statusCode());
        assertEquals(401,request("POST","/api/auth/login",mapper.writeValueAsString(Map.of("email",address,"password","wrong")),null).statusCode());
        assertEquals(200,request("POST","/api/auth/login",mapper.writeValueAsString(Map.of("email",address,"password","pass1234")),null).statusCode());
        assertEquals(200,request("GET","/api/auth/me",null,token).statusCode());
        String backup = "{\"expectedRevision\":0,\"data\":{\"friends\":[],\"groups\":[],\"events\":[]}}";
        assertEquals(401,request("GET","/api/account-backups",null,null).statusCode());
        assertEquals(200,request("POST","/api/account-backups",backup,token).statusCode());
        assertEquals(409,request("POST","/api/account-backups",backup,token).statusCode());
        String otherEmail="other-"+AuthService.id()+"@example.com";
        var other=mapper.readTree(request("POST","/api/auth/register",mapper.writeValueAsString(Map.of("email",otherEmail,"password","pass1234","nickname","다른 회원")),null).body());
        String otherToken=other.path("accessToken").asText();
        assertEquals(0,mapper.readTree(request("GET","/api/account-backups",null,otherToken).body()).path("revision").asInt());
        assertEquals(200,request("POST","/api/account-backups",backup,otherToken).statusCode());
        assertEquals(1,mapper.readTree(request("GET","/api/account-backups",null,token).body()).path("revision").asInt());
        assertEquals(204,request("POST","/api/auth/logout","{}",token).statusCode());
        assertEquals(401,request("GET","/api/auth/me",null,token).statusCode());

        JsonNode start=mapper.readTree(request("POST","/api/auth/naver/start","{}",null).body());
        String attempt=start.path("attemptId").asText(), verifier=start.path("verifier").asText();
        assertTrue(start.path("authorizationUrl").asText().startsWith("https://nid.naver.com/"));
        String completion=mapper.writeValueAsString(Map.of("attemptId",attempt,"verifier",verifier));
        assertEquals("PENDING",mapper.readTree(request("POST","/api/auth/naver/complete",completion,null).body()).path("status").asText());
        assertEquals(401,request("POST","/api/auth/naver/complete",mapper.writeValueAsString(Map.of("attemptId",attempt,"verifier","x".repeat(43))),null).statusCode());
        jdbc.update("UPDATE naver_login_attempts SET status='COMPLETE',user_id=? WHERE id=?",userId,attempt);
        assertFalse(mapper.readTree(request("POST","/api/auth/naver/complete",completion,null).body()).path("accessToken").asText().isBlank());
        assertEquals(401,request("POST","/api/auth/naver/complete",completion,null).statusCode());

        JsonNode cancelled=mapper.readTree(request("POST","/api/auth/naver/start","{}",null).body());
        String state=Arrays.stream(URI.create(cancelled.path("authorizationUrl").asText()).getRawQuery().split("&"))
            .filter(p -> p.startsWith("state=")).map(p -> URLDecoder.decode(p.substring(6),StandardCharsets.UTF_8))
            .findFirst().orElseThrow();
        assertEquals(200,request("GET","/api/auth/naver/callback?state="+state+"&error=access_denied",null,null).statusCode());
        String cancelledCompletion=mapper.writeValueAsString(Map.of("attemptId",cancelled.path("attemptId").asText(),"verifier",cancelled.path("verifier").asText()));
        assertEquals(401,request("POST","/api/auth/naver/complete",cancelledCompletion,null).statusCode());
    }
}
