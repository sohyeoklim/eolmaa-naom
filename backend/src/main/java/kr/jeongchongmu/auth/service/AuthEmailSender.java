package kr.jeongchongmu.auth.service;

import kr.jeongchongmu.auth.dto.AuthMail;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthEmailSender {

    private final ObjectProvider<JavaMailSender> sender;
    private final String from;
    private final String host;

    public AuthEmailSender(ObjectProvider<JavaMailSender> sender, @Value("${JEONGCHONGMU_MAIL_FROM:}") String from, @Value("${spring.mail.host:}") String host) {
        this.sender=sender;this.from=from;this.host=host;
    }

    public void requireConfigured() {
        if(sender.getIfAvailable()==null || from.isBlank() || host.isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"메일 인증을 아직 사용할 수 없어요. 잠시 후 다시 시도해 주세요.");
    }
    public boolean configured(){return sender.getIfAvailable()!=null&&!from.isBlank()&&!host.isBlank();}

    @Async
    @TransactionalEventListener
    public void send(AuthMail mail) {
        var message=new SimpleMailMessage();
        message.setFrom(from);message.setTo(mail.email());
        String purpose=mail.purpose().equals("reset")?"비밀번호 재설정":"이메일 인증";
        message.setSubject("[정총무] "+purpose+" 인증번호");
        message.setText("정총무 "+purpose+" 인증번호는 "+mail.code()+" 입니다.\n\n10분 안에 앱에 입력해 주세요.\n요청하지 않았다면 이 메일을 무시해 주세요. 인증번호를 다른 사람에게 알려주지 마세요.");
        try { sender.getObject().send(message); }
        catch(RuntimeException error) {
            // Do not log recipient addresses, message bodies, codes, or SMTP exception details.
            LoggerFactory.getLogger(AuthEmailSender.class).warn("인증 메일 발송 실패: {}",error.getClass().getSimpleName());
        }
    }
}
