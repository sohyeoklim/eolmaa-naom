package kr.jeongchongmu.global.controller;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HealthControllerTest {
 @Test void databaseFailureIsUnavailableWithoutErrorDetails(){var jdbc=mock(JdbcTemplate.class);when(jdbc.queryForObject("SELECT 1",Integer.class)).thenThrow(new IllegalStateException("private-database-password"));var response=new HealthController(jdbc,mock(StringRedisTemplate.class)).ready();assertEquals(503,response.getStatusCode().value());assertEquals("OUT_OF_SERVICE",response.getBody().get("status"));assertFalse(response.getBody().toString().contains("password"));}
 @Test void missingRedisPingIsUnavailableEvenWhenDatabaseResponds(){var jdbc=mock(JdbcTemplate.class);when(jdbc.queryForObject("SELECT 1",Integer.class)).thenReturn(1);assertEquals(503,new HealthController(jdbc,mock(StringRedisTemplate.class)).ready().getStatusCode().value());}
}
