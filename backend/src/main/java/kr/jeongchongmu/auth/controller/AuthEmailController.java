package kr.jeongchongmu.auth.controller;

import java.util.Map;
import kr.jeongchongmu.auth.dto.EmailCodeRequest;
import kr.jeongchongmu.auth.dto.EmailRequest;
import kr.jeongchongmu.auth.dto.PasswordResetRequest;
import kr.jeongchongmu.auth.service.AuthEmailService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthEmailController {
    private final AuthEmailService service;
    public AuthEmailController(AuthEmailService service) { this.service=service; }

    @PostMapping("/email-verification/request")
    public Map<String,Object> request(@RequestHeader(value="Authorization",required=false) String authorization) { return service.requestVerification(authorization); }
    @PostMapping("/email-verification/confirm")
    public Map<String,Object> confirm(@RequestHeader(value="Authorization",required=false) String authorization,@RequestBody EmailCodeRequest body) { return service.verifyEmail(authorization,body.challengeId(),body.code()); }
    @PostMapping("/password-reset/request")
    public Map<String,Object> requestReset(@RequestBody EmailRequest body) { return service.requestReset(body.email()); }
    @PostMapping("/password-reset/verify")
    public Map<String,Object> verifyReset(@RequestBody EmailCodeRequest body) { return service.verifyReset(body.challengeId(),body.code()); }
    @PostMapping("/password-reset/complete")
    public ResponseEntity<Void> complete(@RequestBody PasswordResetRequest body) { service.resetPassword(body.resetToken(),body.password(),body.passwordConfirmation());return ResponseEntity.noContent().build(); }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> error(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("message",error.getReason()==null?"요청을 처리하지 못했어요.":error.getReason()));
    }
}
