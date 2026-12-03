package kr.jeongchongmu.auth.service;

import java.util.Map;
import kr.jeongchongmu.auth.dto.RegisterRequest;
import kr.jeongchongmu.legal.service.LegalService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthRegistrationService {
    private final AuthService auth;
    private final LegalService legal;
    public AuthRegistrationService(AuthService auth,LegalService legal) { this.auth=auth;this.legal=legal; }

    @Transactional
    public Map<String,Object> register(RegisterRequest request) {
        legal.validateRegistration(request.consents(),request.birthDate()!=null&&!request.birthDate().isBlank()||request.gender()!=null&&!request.gender().isBlank(),request.ageConfirmed());
        legal.validatePublicName(request.nickname());
        legal.validateBirthDateAge(request.birthDate());
        var session=auth.register(request.email(),request.password(),request.fullName(),request.nickname(),request.birthDate(),request.gender());
        String user=(String)((Map<?,?>)session.get("user")).get("id");
        legal.accept(user,request.consents());
        legal.recordAge(user);
        return session;
    }
}
