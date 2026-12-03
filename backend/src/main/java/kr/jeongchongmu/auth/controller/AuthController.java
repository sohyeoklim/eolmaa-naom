package kr.jeongchongmu.auth.controller;

import java.util.Map;
import kr.jeongchongmu.auth.dto.LoginRequest;
import kr.jeongchongmu.auth.dto.RegisterRequest;
import kr.jeongchongmu.auth.service.AuthRegistrationService;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.user.dto.ProfileRequest;
import kr.jeongchongmu.user.service.UserProfileService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** 이메일 가입·로그인과 정총무 세션 API를 제공한다. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final AuthRegistrationService registration;
    private final UserProfileService profiles;
    public AuthController(AuthService auth,AuthRegistrationService registration,UserProfileService profiles) { this.auth=auth;this.registration=registration;this.profiles=profiles; }

    @PostMapping("/register")
    public Map<String,Object> register(@RequestBody RegisterRequest request) {
        return registration.register(request);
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
        return profiles.update(authorization,request);
    }
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value="Authorization",required=false) String authorization) {
        auth.logout(authorization); return ResponseEntity.noContent().build();
    }
    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> error(org.springframework.web.server.ResponseStatusException e){return ResponseEntity.status(e.getStatusCode()).body(Map.of("message",e.getReason()==null?"요청을 처리할 수 없어요.":e.getReason()));}
}
