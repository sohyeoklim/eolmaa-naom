package kr.jeongchongmu.auth.service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import kr.jeongchongmu.auth.dto.AuthMail;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthEmailSenderTest {
    @SuppressWarnings("unchecked")
    private ObjectProvider<JavaMailSender> provider(JavaMailSender transport) {
        var provider=(ObjectProvider<JavaMailSender>)mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(transport);
        when(provider.getObject()).thenReturn(transport);
        when(transport.createMimeMessage()).thenAnswer(invocation->new MimeMessage(Session.getInstance(new Properties())));
        return provider;
    }

    @Test void sendsReadableUtf8AlternativesForVerificationAndReset() throws Exception {
        for(String purpose:new String[]{"verify","reset"}) {
            var transport=mock(JavaMailSender.class);
            var sender=new AuthEmailSender(provider(transport),"no-reply@example.com","smtp.example.com");
            sender.requireConfigured();
            sender.send(new AuthMail("member@example.com","001234",purpose));
            var captured=ArgumentCaptor.forClass(MimeMessage.class);
            verify(transport).send(captured.capture());

            // Serialize and parse the message to exercise MIME headers, encodings and body structure.
            var bytes=new ByteArrayOutputStream();
            captured.getValue().saveChanges();captured.getValue().writeTo(bytes);
            var message=new MimeMessage(Session.getInstance(new Properties()),new ByteArrayInputStream(bytes.toByteArray()));
            var from=(InternetAddress)message.getFrom()[0];
            assertEquals("no-reply@example.com",from.getAddress());assertEquals("얼마 나옴",from.getPersonal());
            assertEquals("member@example.com",((InternetAddress)message.getAllRecipients()[0]).getAddress());
            String label=purpose.equals("reset")?"비밀번호 재설정":"이메일 인증";
            assertEquals("[얼마 나옴] "+label+" 인증번호",message.getSubject());
            var root=(Multipart)message.getContent();
            assertEquals(1,root.getCount());
            var alternative=root.getBodyPart(0);
            assertTrue(alternative.isMimeType("multipart/alternative"));
            var parts=(Multipart)alternative.getContent();assertEquals(2,parts.getCount());
            assertTrue(parts.getBodyPart(0).isMimeType("text/plain"));
            assertTrue(parts.getBodyPart(1).isMimeType("text/html"));
            String text=(String)parts.getBodyPart(0).getContent(),html=(String)parts.getBodyPart(1).getContent();
            for(String body:new String[]{text,html}) {
                assertTrue(body.contains("001234"));assertTrue(body.contains("10분"));
                assertTrue(body.contains(label));assertTrue(body.contains("다른 사람에게"));
            }
            assertTrue(html.contains("lang=\"ko\""));assertTrue(html.contains("max-width:560px"));
            assertFalse(html.contains("{{"));assertFalse(html.contains("<img"));assertFalse(html.contains("<script"));
            // Review artifacts contain fictitious recipient/code values only; no SMTP connection is used.
            var preview=Path.of("build","auth-mail-preview");Files.createDirectories(preview);
            Files.writeString(preview.resolve(purpose+".html"),html);
            Files.write(preview.resolve(purpose+".eml"),bytes.toByteArray());
        }
    }

    @Test void escapesDynamicTextInTheHtmlAlternative() {
        var content=AuthEmailTemplate.render(new AuthMail("member@example.com","<img src=x>&\"","verify"));
        assertFalse(content.html().contains("<img"));assertTrue(content.html().contains("&lt;img src=x&gt;&amp;&quot;"));
    }

    @Test void refusesIncompleteConfigurationAndHandlesTransportFailure() {
        var transport=mock(JavaMailSender.class);var provider=provider(transport);
        assertThrows(ResponseStatusException.class,()->new AuthEmailSender(provider,"","smtp.example.com").requireConfigured());
        assertThrows(ResponseStatusException.class,()->new AuthEmailSender(provider,"from@example.com","").requireConfigured());
        doThrow(new MailSendException("test failure")).when(transport).send(any(MimeMessage.class));
        assertDoesNotThrow(()->new AuthEmailSender(provider,"from@example.com","smtp.example.com").send(new AuthMail("to@example.com","123456","verify")));
        verify(transport).send(any(MimeMessage.class));
    }

    @Test void invalidRecipientDoesNotEscapeTheAsyncHandler() {
        var transport=mock(JavaMailSender.class);var sender=new AuthEmailSender(provider(transport),"from@example.com","smtp.example.com");
        assertDoesNotThrow(()->sender.send(new AuthMail("invalid@@example.com","123456","verify")));
        verify(transport,never()).send(any(MimeMessage.class));
    }
}
