package kr.jeongchongmu.auth.service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.UUID;
import kr.jeongchongmu.auth.repository.RedisEmailChallengeStore;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.data.redis.connection.RedisPassword;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;

abstract class RedisEmailTestSupport {
    private static LettuceConnectionFactory factory;
    protected StringRedisTemplate redis;
    protected RedisEmailChallengeStore challenges;
    protected String prefix;
    @BeforeAll static void connectRedis() {
        var config=new RedisStandaloneConfiguration(System.getenv().getOrDefault("JEONGCHONGMU_TEST_REDIS_HOST","127.0.0.1"),Integer.parseInt(System.getenv("JEONGCHONGMU_TEST_REDIS_PORT")));
        String password=System.getenv("JEONGCHONGMU_TEST_REDIS_PASSWORD");
        if(password!=null&&!password.isBlank())config.setPassword(RedisPassword.of(password));
        factory=new LettuceConnectionFactory(config,LettuceClientConfiguration.builder().commandTimeout(Duration.ofSeconds(2)).shutdownTimeout(Duration.ofMillis(100)).build());
        factory.afterPropertiesSet();factory.start();
    }
    @BeforeEach void isolatedRedisKeys() {
        redis=new StringRedisTemplate(factory);
        prefix="jeongchongmu:{auth-email-test-"+UUID.randomUUID()+"}:";
        challenges=new RedisEmailChallengeStore(redis,prefix);
    }
    @AfterEach void cleanOnlyThisTestKeys() {
        var keys=new ArrayList<String>();
        try(var cursor=redis.scan(ScanOptions.scanOptions().match(prefix+"*").count(100).build())){cursor.forEachRemaining(keys::add);}
        if(!keys.isEmpty())redis.delete(keys);
    }
    @AfterAll static void disconnectRedis() { if(factory!=null)factory.destroy(); }
}
