package kr.jeongchongmu;

import static org.junit.jupiter.api.Assertions.*;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
 "server.address=127.0.0.1",
 "app.legacy-backup-enabled=true",
 "spring.datasource.url=${JEONGCHONGMU_TEST_DB_URL}",
 "spring.datasource.username=${JEONGCHONGMU_TEST_DB_USERNAME}",
 "spring.datasource.password=${JEONGCHONGMU_TEST_DB_PASSWORD}",
 "app.dev-token=testing-local-secret-1234567890"
})
@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_DB_URL", matches="jdbc:mysql:.*")
class BackupControllerTest {
 @LocalServerPort int port;
 @Autowired JdbcTemplate jdbc;
 HttpClient client=HttpClient.newHttpClient();
 HttpResponse<String> call(String method,String token,String json) throws Exception {
  HttpRequest.Builder request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api/backup"));
  if(token != null) request.header("Authorization", "Bearer " + token);
  if(method.equals("POST")) request.header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(json));
  else request.GET();
  return client.send(request.build(),HttpResponse.BodyHandlers.ofString());
 }
 @Test void authenticationAndConflictingBackupsPreservePriorData() throws Exception {
  jdbc.update("DELETE FROM backup_history");
  String token="testing-local-secret-1234567890";
  assertEquals(401, call("GET",null,null).statusCode());
  assertEquals(401, call("GET","wrong",null).statusCode());
  assertTrue(call("GET",token,null).body().contains("\"revision\":0"));
  String payload="{\"expectedRevision\":0,\"data\":{\"friends\":[{\"name\":\"A\"}],\"groups\":[],\"events\":[]}}";
  assertEquals(200,call("POST",token,payload).statusCode());
  assertEquals(409,call("POST",token,payload).statusCode());
  assertTrue(call("GET",token,null).body().contains("\"name\":\"A\""));
  assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM backup_history",Integer.class));
  assertEquals(400,call("POST",token,"{\"expectedRevision\":1,\"data\":{}}").statusCode());
 }
}
