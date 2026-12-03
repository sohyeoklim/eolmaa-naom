package kr.jeongchongmu.auth.service;

import java.util.Locale;
import java.util.Map;
import kr.jeongchongmu.auth.dto.AuthMail;
import kr.jeongchongmu.auth.dto.EmailChallenge;
import kr.jeongchongmu.auth.repository.AuthRepository;
import kr.jeongchongmu.auth.repository.RedisEmailChallengeStore;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthEmailService {
    private final AuthRepository accounts;
    private final AuthService auth;
    private final AuthEmailSender mail;
    private final ApplicationEventPublisher events;
    private final RedisEmailChallengeStore store;
    private final BCryptPasswordEncoder codes=new BCryptPasswordEncoder();
    private final String dummyCodeHash=codes.encode("000000");
    private final java.security.SecureRandom random=new java.security.SecureRandom();

    public AuthEmailService(AuthRepository accounts,AuthService auth,AuthEmailSender mail,ApplicationEventPublisher events,RedisEmailChallengeStore store) {
        this.accounts=accounts;this.auth=auth;this.mail=mail;this.events=events;this.store=store;
    }
    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,"인증번호가 올바르지 않거나 만료됐어요. 다시 발급받아 주세요.");
    }
    private ResponseStatusException invalidCode() { codes.matches("000000",dummyCodeHash);return invalid(); }
    private String user(String authorization) { return (String)auth.me(authorization).get("id"); }

    @Transactional
    public Map<String,Object> requestVerification(String authorization) {
        var rows=accounts.emailForUser(user(authorization));
        if(rows.isEmpty())throw invalid();
        return request((String)rows.getFirst().get("email"),"verify");
    }
    @Transactional
    public Map<String,Object> requestReset(String inputEmail) { return request(AuthService.email(inputEmail),"reset"); }

    private Map<String,Object> request(String email,String purpose) {
        mail.requireConfigured();
        String address=AuthService.email(email),key=AuthService.digest(address);
        // Use the same account lock as password changes and logins.
        var matchedAccounts=accounts.lockAccountByEmail(address);
        String user=matchedAccounts.isEmpty()?null:(String)matchedAccounts.getFirst().get("user_id");
        String id=AuthService.id(),code=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000));
        store.issue(new EmailChallenge(id,key,user,purpose,codes.encode(code)));
        if(user!=null)events.publishEvent(new AuthMail(address,code,purpose));
        return Map.of("challengeId",id,"expiresIn",600,"resendAfter",60,
            "message",purpose.equals("reset")?"가입한 이메일이라면 인증번호를 보내드려요. 메일함과 스팸함을 확인해 주세요.":"인증번호를 보내드려요. 메일함과 스팸함을 확인해 주세요.");
    }
    private EmailChallenge challenge(String id,String purpose,String expectedUser) {
        if(id==null||!id.matches("[a-fA-F0-9-]{36}"))throw invalidCode();
        var value=store.get(id);
        if(value==null||value.userId()==null||value.userId().isBlank()||!purpose.equals(value.purpose())||value.codeHash()==null||
            (expectedUser!=null&&!expectedUser.equals(value.userId())))throw invalidCode();
        lockAccount(value.userId());
        return value;
    }
    private void lockAccount(String user) {
        if(!accounts.lockActiveAccount(user))throw invalidCode();
    }
    private void verifyCode(EmailChallenge value,String code,String proofHash) {
        boolean matches=codes.matches(code!=null&&code.length()<=6?code:"",value.codeHash());
        if(!store.confirm(value,matches&&code!=null&&code.matches("[0-9]{6}"),proofHash))throw invalid();
        accounts.verifyEmail(value.userId(),AuthService.now());
    }
    @Transactional
    public Map<String,Object> verifyEmail(String authorization,String id,String code) {
        verifyCode(challenge(id,"verify",user(authorization)),code,null);
        return Map.of("emailVerified",true);
    }
    @Transactional
    public Map<String,Object> verifyReset(String id,String code) {
        var value=challenge(id,"reset",null);
        String token=auth.randomToken();
        verifyCode(value,code,AuthService.digest(token));
        return Map.of("resetToken",token,"expiresIn",600);
    }
    @Transactional
    public void resetPassword(String token,String password,String confirmation) {
        if(token==null||!token.matches("[A-Za-z0-9_-]{43}"))throw invalid();
        AuthService.validatePassword(password);
        if(!password.equals(confirmation))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"비밀번호 확인이 일치하지 않아요.");
        String hash=AuthService.digest(token);
        var value=store.getProof(hash);
        if(value==null||!"reset".equals(value.purpose())||value.userId()==null||value.userId().isBlank())throw invalid();
        lockAccount(value.userId());
        // Consume before SQL writes. SQL failure requires a new proof instead of resurrecting one.
        if(!store.consumeProof(value,hash))throw invalid();
        if(accounts.resetVerifiedPassword(value.userId(),codes.encode(password))!=1)throw invalid();
        accounts.deleteUserSessions(value.userId());
    }
}
