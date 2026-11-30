package kr.jeongchongmu.auth;

import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** 이메일 및 네이버 로그인과 정총무 세션 API를 제공한다. */
@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins={"http://localhost:8081", "http://127.0.0.1:8081", "http://localhost:8082", "http://127.0.0.1:8082"})
public class AuthController {
    private final AuthService auth;
    private final NaverLoginService naver;
    public AuthController(AuthService auth, NaverLoginService naver) { this.auth=auth; this.naver=naver; }

    public record RegisterRequest(String email, String password, String nickname, String birthDate) {}
    public record ProfileRequest(String nickname, String birthDate) {}
    public record LoginRequest(String email, String password) {}
    public record CompleteRequest(String attemptId, String verifier) {}

    @PostMapping("/register")
    public Map<String,Object> register(@RequestBody RegisterRequest request) {
        return auth.register(request.email(),request.password(),request.nickname(),request.birthDate());
    }
    @PostMapping("/login")
    public Map<String,Object> login(@RequestBody LoginRequest request) {
        return auth.login(request.email(),request.password());
    }
    @GetMapping("/me")
    public Map<String,Object> me(@RequestHeader(value="Authorization",required=false) String authorization) {
        return auth.me(authorization);
    }
    @PostMapping("/me")
    public Map<String,Object> updateProfile(@RequestHeader(value="Authorization",required=false) String authorization,
            @RequestBody ProfileRequest request) {
        return auth.updateProfile(authorization, request.nickname(), request.birthDate());
    }
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value="Authorization",required=false) String authorization) {
        auth.logout(authorization); return ResponseEntity.noContent().build();
    }
    @PostMapping("/naver/start")
    public Map<String,String> startNaver() { return naver.start(); }
    @GetMapping(value="/naver/callback",produces=MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> callback(@RequestParam(required=false) String state,
            @RequestParam(required=false) String code, @RequestParam(required=false) String error) {
        boolean success=naver.callback(state,code,error);
        String message=success ? "로그인이 완료되었습니다. 이 창을 닫고 정총무 앱으로 돌아가 주세요." : "로그인에 실패했습니다. 이 창을 닫고 다시 시도해 주세요.";
        return ResponseEntity.ok().header("Cache-Control","no-store").header("Referrer-Policy","no-referrer")
            .body("<!doctype html><html lang=\"ko\"><meta charset=\"utf-8\"><title>정총무 로그인</title><body><p>"+message+"</p></body></html>");
    }
    @PostMapping("/naver/complete")
    public Map<String,Object> completeNaver(@RequestBody CompleteRequest request) {
        return naver.complete(request.attemptId(),request.verifier());
    }
}
