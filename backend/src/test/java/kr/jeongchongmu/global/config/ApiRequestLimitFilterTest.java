package kr.jeongchongmu.global.config;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.mock.web.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ApiRequestLimitFilterTest {
 @Test void rejectsRateLimitAndFailsClosedWithoutLeakingRedisDetails()throws Exception{var redis=mock(StringRedisTemplate.class);when(redis.execute(any(RedisScript.class),anyList(),any(Object[].class))).thenReturn(31L);var r=new MockHttpServletRequest("POST","/api/auth/login");var response=new MockHttpServletResponse();new ApiRequestLimitFilter(redis).doFilter(r,response,(a,b)->fail("must not authenticate"));assertEquals(429,response.getStatus());assertEquals("900",response.getHeader("Retry-After"));
  when(redis.execute(any(RedisScript.class),anyList(),any(Object[].class))).thenThrow(new IllegalStateException("secret redis-password"));response=new MockHttpServletResponse();new ApiRequestLimitFilter(redis).doFilter(r,response,(a,b)->fail("must not authenticate"));assertEquals(503,response.getStatus());assertFalse(response.getContentAsString().contains("secret"));
 }
 @Test void readingPublicDocumentsDoesNotRequireRedis()throws Exception{var redis=mock(StringRedisTemplate.class);var r=new MockHttpServletRequest("GET","/public/privacy");new ApiRequestLimitFilter(redis).doFilter(r,new MockHttpServletResponse(),(a,b)->{});verifyNoInteractions(redis);}
}
