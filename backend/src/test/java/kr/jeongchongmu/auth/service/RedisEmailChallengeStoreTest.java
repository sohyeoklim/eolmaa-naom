package kr.jeongchongmu.auth.service;

import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import kr.jeongchongmu.auth.dto.EmailChallenge;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named="JEONGCHONGMU_TEST_REDIS_PORT",matches="[0-9]+")
class RedisEmailChallengeStoreTest extends RedisEmailTestSupport {
    private EmailChallenge value(String purpose){return new EmailChallenge(UUID.randomUUID().toString(),"recipient-hash","user",purpose,"bcrypt-hash");}
    @Test void everyKeyExpiresAndCodeExpiryIsEnforcedByRedis() throws Exception {
        var value=value("verify");challenges.issue(value);
        assertTrue(redis.getExpire(challenges.challengeKey(value.id()))>590);
        assertTrue(redis.getExpire(challenges.currentKey(value.emailHash(),"verify"))>590);
        assertTrue(redis.getExpire(challenges.cooldownKey(value.emailHash(),"verify"))>0);
        assertTrue(redis.getExpire(challenges.rateKey(value.emailHash(),"verify"))>3500);
        redis.expire(challenges.challengeKey(value.id()),Duration.ofMillis(50));
        long until=System.nanoTime()+Duration.ofSeconds(2).toNanos();
        while(redis.hasKey(challenges.challengeKey(value.id()))&&System.nanoTime()<until)Thread.sleep(10);
        assertNull(challenges.get(value.id()));assertFalse(challenges.confirm(value,true,null));
    }
    @Test void confirmationIsAtomicAndOnlyOneConcurrentCallerReceivesAProof() throws Exception {
        var value=value("reset");challenges.issue(value);
        Callable<Boolean> confirm=()->challenges.confirm(value,true,UUID.randomUUID().toString());
        try(var executor=Executors.newFixedThreadPool(8)){
            var results=executor.invokeAll(java.util.Collections.nCopies(8,confirm));
            int successes=0;for(var result:results)if(result.get())successes++;
            assertEquals(1,successes);
        }
    }
    @Test void concurrentIssuingCannotBypassCooldownOrIncreaseTheHourlyCountTwice() throws Exception {
        Callable<Boolean> issue=()->{try{challenges.issue(value("verify"));return true;}catch(ResponseStatusException error){assertEquals(HttpStatus.TOO_MANY_REQUESTS,error.getStatusCode());return false;}};
        try(var executor=Executors.newFixedThreadPool(8)){
            var results=executor.invokeAll(java.util.Collections.nCopies(8,issue));
            int successes=0;for(var result:results)if(result.get())successes++;
            assertEquals(1,successes);assertEquals("1",redis.opsForValue().get(challenges.rateKey("recipient-hash","verify")));
        }
    }
    @Test void reissuingInvalidatesAProofAndWrongAttemptsDoNotExtendTheCodeTtl() {
        var first=value("reset");challenges.issue(first);assertTrue(challenges.confirm(first,true,"proof-hash"));
        assertTrue(redis.getExpire(challenges.proofKey("proof-hash"))>590);
        redis.delete(challenges.cooldownKey(first.emailHash(),"reset"));
        var next=value("reset");challenges.issue(next);assertFalse(challenges.consumeProof(first,"proof-hash"));
        redis.expire(challenges.challengeKey(next.id()),Duration.ofSeconds(30));
        assertFalse(challenges.confirm(next,false,null));assertTrue(redis.getExpire(challenges.challengeKey(next.id()))<=30);
    }
    @Test void successfulConsumptionInvalidatesBothPurposesAndDoesNotDeleteRateLimits() {
        var verify=value("verify");var reset=value("reset");challenges.issue(verify);challenges.issue(reset);
        assertTrue(challenges.confirm(reset,true,"proof-hash"));assertTrue(challenges.consumeProof(reset,"proof-hash"));
        assertFalse(challenges.confirm(verify,true,null));assertFalse(challenges.consumeProof(reset,"proof-hash"));
        assertTrue(redis.hasKey(challenges.rateKey(reset.emailHash(),"reset")));
        assertFalse(redis.hasKey(challenges.proofKey("proof-hash")));
    }
}
