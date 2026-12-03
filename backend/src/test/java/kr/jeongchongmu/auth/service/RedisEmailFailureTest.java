package kr.jeongchongmu.auth.service;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.dto.EmailChallenge;
import kr.jeongchongmu.auth.repository.AuthRepository;
import kr.jeongchongmu.auth.repository.RedisEmailChallengeStore;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RedisEmailFailureTest {
    @SuppressWarnings("unchecked") @Test void connectionFailuresBecomeServiceUnavailable() {
        var redis=mock(StringRedisTemplate.class);
        doThrow(new RedisConnectionFailureException("offline")).when(redis).execute(any(RedisScript.class),anyList(),any(Object[].class));
        var store=new RedisEmailChallengeStore(redis);
        var error=assertThrows(ResponseStatusException.class,()->store.issue(new EmailChallenge("id","hash","user","verify","code-hash")));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,error.getStatusCode());
    }
    @Test void unavailableRedisDoesNotSendMailOrWriteTemporaryDataToMysql() {
        var jdbc=mock(JdbcTemplate.class);var auth=mock(AuthService.class);var mail=mock(AuthEmailSender.class);
        var publisher=mock(ApplicationEventPublisher.class);var store=mock(RedisEmailChallengeStore.class);
        when(jdbc.queryForList(anyString(),anyString())).thenReturn(List.of(Map.of("user_id","user")));
        doThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE)).when(store).issue(any());
        var service=new AuthEmailService(new AuthRepository(jdbc),auth,mail,publisher,store);
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,assertThrows(ResponseStatusException.class,()->service.requestReset("member@example.com")).getStatusCode());
        verifyNoInteractions(publisher);verify(jdbc,never()).update(anyString(),any(Object[].class));
    }
    @Test void unavailableProofConsumptionCannotChangeThePasswordOrRevokeSessions() {
        var jdbc=mock(JdbcTemplate.class);var auth=mock(AuthService.class);var mail=mock(AuthEmailSender.class);
        var publisher=mock(ApplicationEventPublisher.class);var store=mock(RedisEmailChallengeStore.class);
        var proof=new EmailChallenge("id","hash","user","reset",null);
        when(store.getProof(anyString())).thenReturn(proof);
        when(jdbc.queryForList(anyString(),anyString())).thenReturn(List.of(Map.of("user_id","user")));
        when(store.consumeProof(any(),anyString())).thenThrow(new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE));
        var service=new AuthEmailService(new AuthRepository(jdbc),auth,mail,publisher,store);
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE,assertThrows(ResponseStatusException.class,()->service.resetPassword("x".repeat(43),"newpass123","newpass123")).getStatusCode());
        verify(jdbc,never()).update(anyString(),any(Object[].class));
    }
}
