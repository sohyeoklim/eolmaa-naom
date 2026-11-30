package kr.jeongchongmu.auth;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** 네이버 인증 상태를 일회용으로 확인하고 정총무 계정에 연결한다. */
@Service
public class NaverLoginService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AuthService auth;
    private final ObjectMapper mapper;
    private final String clientId, clientSecret, redirectUri;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public NaverLoginService(JdbcTemplate jdbc, TransactionTemplate tx, AuthService auth, ObjectMapper mapper,
            @Value("${app.naver.client-id:}") String clientId,
            @Value("${app.naver.client-secret:}") String clientSecret,
            @Value("${app.naver.redirect-uri:}") String redirectUri) {
        this.jdbc=jdbc; this.tx=tx; this.auth=auth; this.mapper=mapper;
        this.clientId=clientId; this.clientSecret=clientSecret; this.redirectUri=redirectUri;
    }

    public Map<String, String> start() {
        if (clientId.isBlank() || clientSecret.isBlank() || redirectUri.isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "네이버 로그인이 설정되지 않았습니다.");
        URI callback;
        try { callback = URI.create(redirectUri); }
        catch (IllegalArgumentException e) { throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "콜백 주소가 올바르지 않습니다."); }
        if (callback.getHost() == null || callback.getUserInfo() != null || callback.getFragment() != null ||
            !("https".equals(callback.getScheme()) || ("http".equals(callback.getScheme()) &&
                ("localhost".equals(callback.getHost()) || "127.0.0.1".equals(callback.getHost())))))
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "콜백에는 HTTPS 주소가 필요합니다.");
        String attemptId=AuthService.id(), state=auth.randomToken(), verifier=auth.randomToken();
        var now=AuthService.now();
        jdbc.update("INSERT INTO naver_login_attempts(id,state_hash,verifier_hash,status,expires_at,created_at) VALUES (?,?,?,'PENDING',?,?)",
            attemptId, AuthService.digest(state), AuthService.digest(verifier), now.plusMinutes(10), now);
        String url=UriComponentsBuilder.fromUriString("https://nid.naver.com/oauth2.0/authorize")
            .queryParam("response_type","code").queryParam("client_id",clientId)
            .queryParam("redirect_uri",redirectUri).queryParam("state",state).build().encode().toUriString();
        return Map.of("attemptId",attemptId, "verifier",verifier, "authorizationUrl",url);
    }

    public boolean callback(String state, String code, String error) {
        if (state == null || state.length() != 43) return false;
        String stateHash=AuthService.digest(state);
        int claimed=jdbc.update("UPDATE naver_login_attempts SET status='PROCESSING' WHERE state_hash=? AND status='PENDING' AND expires_at>?",
            stateHash, AuthService.now());
        if (claimed != 1) return false;
        try {
            if (error != null || code == null || code.isBlank() || code.length() > 2048) throw new IllegalStateException();
            JsonNode token=exchange(code, state);
            String accessToken=token.path("access_token").asText("");
            if (accessToken.isBlank()) throw new IllegalStateException();
            HttpRequest request=HttpRequest.newBuilder(URI.create("https://openapi.naver.com/v1/nid/me"))
                .timeout(Duration.ofSeconds(10)).header("Authorization","Bearer "+accessToken).GET().build();
            HttpResponse<String> response=client.send(request,HttpResponse.BodyHandlers.ofString());
            if (response.statusCode()!=200) throw new IllegalStateException();
            JsonNode profile=mapper.readTree(response.body());
            String providerId=profile.path("response").path("id").asText("");
            String name=profile.path("response").path("nickname").asText("").trim();
            if (!"00".equals(profile.path("resultcode").asText("")) || providerId.isBlank() || providerId.length()>255)
                throw new IllegalStateException();
            if (name.isEmpty() || name.length()>50) name="정총무 사용자";
            final String nickname=name;
            tx.executeWithoutResult(status -> {
                List<String> users=jdbc.queryForList("SELECT a.user_id FROM user_auth_accounts a JOIN users u ON u.id=a.user_id WHERE a.provider='NAVER' AND a.provider_user_id=? AND u.deleted_at IS NULL",String.class,providerId);
                String userId;
                if (users.isEmpty()) {
                    userId=AuthService.id();
                    var now=AuthService.now();
                    jdbc.update("INSERT INTO users(id,nickname,created_at,updated_at) VALUES (?,?,?,?)",userId,nickname,now,now);
                    jdbc.update("INSERT INTO user_auth_accounts(id,user_id,provider,provider_user_id,created_at) VALUES (?,?,'NAVER',?,?)",AuthService.id(),userId,providerId,now);
                } else userId=users.get(0);
                int saved=jdbc.update("UPDATE naver_login_attempts SET user_id=?,status='COMPLETE' WHERE state_hash=? AND status='PROCESSING' AND expires_at>?",userId,stateHash,AuthService.now());
                if (saved != 1) throw new IllegalStateException();
            });
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            // 사용자나 로그에 인증 코드, 프로필 및 공급자 토큰을 노출하지 않는다.
        }
        jdbc.update("UPDATE naver_login_attempts SET status='FAILED' WHERE state_hash=? AND status='PROCESSING'",stateHash);
        return false;
    }

    private JsonNode exchange(String code, String state) throws Exception {
        String form="grant_type=authorization_code&client_id="+enc(clientId)+"&client_secret="+enc(clientSecret)
            +"&code="+enc(code)+"&state="+enc(state);
        HttpRequest req=HttpRequest.newBuilder(URI.create("https://nid.naver.com/oauth2.0/token"))
            .timeout(Duration.ofSeconds(10)).header("Content-Type","application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(form)).build();
        HttpResponse<String> res=client.send(req,HttpResponse.BodyHandlers.ofString());
        if (res.statusCode()!=200) throw new IllegalStateException();
        return mapper.readTree(res.body());
    }

    private String enc(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8); }

    public Map<String,Object> complete(String attemptId, String verifier) {
        if (attemptId == null || attemptId.length()!=36 || verifier == null || verifier.length()!=43)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "로그인 요청이 올바르지 않습니다.");
        return tx.execute(status -> {
            var rows=jdbc.queryForList("SELECT status,user_id FROM naver_login_attempts WHERE id=? AND verifier_hash=? AND expires_at>? FOR UPDATE",
                attemptId,AuthService.digest(verifier),AuthService.now());
            if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인 요청이 만료되었거나 올바르지 않습니다.");
            var row=rows.get(0);
            String result=(String)row.get("status");
            if ("PENDING".equals(result) || "PROCESSING".equals(result)) return Map.of("status","PENDING");
            if (!"COMPLETE".equals(result)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "네이버 로그인이 완료되지 않았습니다.");
            jdbc.update("UPDATE naver_login_attempts SET status='CONSUMED' WHERE id=?",attemptId);
            return auth.issue((String)row.get("user_id"));
        });
    }
}
