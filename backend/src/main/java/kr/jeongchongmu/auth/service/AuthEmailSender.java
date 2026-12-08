package kr.jeongchongmu.auth.service;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import jakarta.mail.MessagingException;
import kr.jeongchongmu.auth.dto.AuthMail;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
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
        try {
            var transport=sender.getObject();
            var message=transport.createMimeMessage();
            var helper=new MimeMessageHelper(message,MimeMessageHelper.MULTIPART_MODE_MIXED,StandardCharsets.UTF_8.name());
            var content=AuthEmailTemplate.render(mail);
            helper.setFrom(from,"얼마 나옴");helper.setTo(mail.email());
            helper.setSubject(content.subject());
            helper.setText(content.text(),content.html());
            transport.send(message);
        } catch(MessagingException | UnsupportedEncodingException | RuntimeException error) {
            // Do not log recipient addresses, message bodies, codes, or SMTP exception details.
            LoggerFactory.getLogger(AuthEmailSender.class).warn("인증 메일 발송 실패: {}",error.getClass().getSimpleName());
        }
    }
}
