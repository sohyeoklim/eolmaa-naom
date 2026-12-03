package kr.jeongchongmu.auth.service;

import kr.jeongchongmu.auth.dto.AuthMail;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthEmailSenderTest {
    @SuppressWarnings("unchecked") @Test void sendsPurposeAndCodeToTheConfiguredRecipient() {
        var provider=(ObjectProvider<JavaMailSender>)mock(ObjectProvider.class);
        var transport=mock(JavaMailSender.class);
        when(provider.getIfAvailable()).thenReturn(transport);when(provider.getObject()).thenReturn(transport);
        var sender=new AuthEmailSender(provider,"no-reply@example.com","smtp.example.com");sender.requireConfigured();
        sender.send(new AuthMail("member@example.com","001234","reset"));
        var captured=ArgumentCaptor.forClass(SimpleMailMessage.class);verify(transport).send(captured.capture());
        var message=captured.getValue();assertEquals("no-reply@example.com",message.getFrom());
        assertArrayEquals(new String[]{"member@example.com"},message.getTo());
        assertTrue(message.getSubject().contains("비밀번호 재설정"));assertTrue(message.getText().contains("001234"));assertTrue(message.getText().contains("10분"));
    }
    @SuppressWarnings("unchecked") @Test void refusesIncompleteConfigurationAndHandlesTransportFailure() {
        var provider=(ObjectProvider<JavaMailSender>)mock(ObjectProvider.class);var transport=mock(JavaMailSender.class);
        when(provider.getIfAvailable()).thenReturn(transport);when(provider.getObject()).thenReturn(transport);
        assertThrows(ResponseStatusException.class,()->new AuthEmailSender(provider,"","smtp.example.com").requireConfigured());
        assertThrows(ResponseStatusException.class,()->new AuthEmailSender(provider,"from@example.com","").requireConfigured());
        doThrow(new MailSendException("test failure")).when(transport).send(any(SimpleMailMessage.class));
        assertDoesNotThrow(()->new AuthEmailSender(provider,"from@example.com","smtp.example.com").send(new AuthMail("to@example.com","123456","verify")));
    }
}
