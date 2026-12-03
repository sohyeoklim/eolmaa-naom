package kr.jeongchongmu.auth.service;

import java.net.URI;
import java.net.http.*;
import java.util.Map;
import kr.jeongchongmu.auth.repository.AuthRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT,properties={
    "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}",
    "spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}",
    "spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}","spring.data.redis.host=${JEONGCHONGMU_TEST_REDIS_HOST:127.0.0.1}","spring.data.redis.port=${JEONGCHONGMU_TEST_REDIS_PORT}","spring.data.redis.password=","spring.data.redis.database=3"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL",matches="jdbc:mysql:.*")
class AccountIsolationIntegrationTest {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final ObjectMapper mapper=new ObjectMapper();
    private final HttpClient client=HttpClient.newHttpClient();
    private HttpResponse<String> call(String method,String path,String body,String token)throws Exception{
        if(path.equals("/api/auth/register"))body=ReleaseConsentFixture.attach(jdbc,body);
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+path));
        if(token!=null)builder.header("Authorization","Bearer "+token);
        if(method.equals("POST"))builder.header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(),HttpResponse.BodyHandlers.ofString());
    }
    private JsonNode signup()throws Exception{
        var response=call("POST","/api/auth/register",mapper.writeValueAsString(Map.of("fullName","홍길동","email",AuthService.id()+"@example.com","nickname","격리 테스트","password","account1234")),null);
        assertEquals(200,response.statusCode());return mapper.readTree(response.body());
    }
    @Test void separatesAccountsRetainsServerRecordsAcrossDevicesAndRejectsRevokedSessions()throws Exception{
        var a=signup();var b=signup();String ta=a.path("accessToken").asText(),tb=b.path("accessToken").asText();
        String ua=a.path("user").path("id").asText(),ub=b.path("user").path("id").asText();
        String payload="{\"expectedRevision\":0,\"data\":{\"friends\":[{\"id\":\"a\",\"name\":\"A-private\"}],\"groups\":[],\"events\":[]}}";
        for(String endpoint:new String[]{"/api/account-data"}){
            assertEquals(401,call("GET",endpoint,null,null).statusCode());
            assertEquals(401,call("POST",endpoint,payload,null).statusCode());
            assertEquals(401,call("GET",endpoint,null,"x".repeat(43)).statusCode());
        }
        assertEquals(200,call("POST","/api/account-data",payload,ta).statusCode());
        var own=call("GET","/api/account-data?userId="+ub,null,ta);
        assertTrue(own.body().contains("A-private"));assertEquals("no-store",own.headers().firstValue("Cache-Control").orElseThrow());
        assertFalse(call("GET","/api/account-data?userId="+ua,null,tb).body().contains("A-private"));
        assertEquals(200,call("POST","/api/account-data?userId="+ua,payload.replace("A-private","B-private"),tb).statusCode());
        assertFalse(call("GET","/api/account-data",null,ta).body().contains("B-private"));
        assertEquals(409,call("POST","/api/account-data",payload,ta).statusCode());
        assertEquals(404,call("GET","/api/account-data/"+ua,null,tb).statusCode());
        // A new valid session for the same user models another device; data is on the server.
        var auth=new AuthService(new AuthRepository(jdbc));
        String anotherDevice=(String)auth.issue(ua).get("accessToken");
        assertTrue(call("GET","/api/account-data",null,anotherDevice).body().contains("A-private"));
        for(String endpoint:new String[]{"/api/account-backups","/api/backup"}){
            assertEquals(404,call("GET",endpoint,null,ta).statusCode());
            assertEquals(404,call("POST",endpoint,"{}",ta).statusCode());
        }
        assertEquals(204,call("POST","/api/auth/logout","{}",ta).statusCode());
        assertEquals(401,call("GET","/api/account-data",null,ta).statusCode());
        assertTrue(call("GET","/api/account-data",null,anotherDevice).body().contains("A-private"));
        jdbc.update("UPDATE auth_session SET expires_at='2000-01-01' WHERE user_id=?",ub);
        assertEquals(401,call("GET","/api/account-data",null,tb).statusCode());
    }
}
