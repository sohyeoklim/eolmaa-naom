package kr.jeongchongmu.auth;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** 이메일 가입·로그인과 정총무 세션 API를 제공한다. */
@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins={"http://localhost:8081", "http://127.0.0.1:8081", "http://localhost:8082", "http://127.0.0.1:8082", "http://localhost:8083", "http://127.0.0.1:8083"})
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth) { this.auth=auth; }

    public record RegisterRequest(String email, String password, String fullName, String nickname, String birthDate, String gender) {}
    public record ProfileRequest(String fullName, String nickname, String birthDate, String gender) {}
    public record LoginRequest(String email, String password) {}

    @PostMapping("/register")
    public Map<String,Object> register(@RequestBody RegisterRequest request) {
        return auth.register(request.email(),request.password(),request.fullName(),request.nickname(),request.birthDate(),request.gender());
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
        return auth.updateProfile(authorization, request.fullName(), request.nickname(), request.birthDate(), request.gender());
    }
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value="Authorization",required=false) String authorization) {
        auth.logout(authorization); return ResponseEntity.noContent().build();
    }
}
