package kr.jeongchongmu.global.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Shared Redis limits; never trust a caller-supplied forwarded IP header. */
@Component
public class ApiRequestLimitFilter extends OncePerRequestFilter {
 private final StringRedisTemplate redis;
 private static final DefaultRedisScript<Long> COUNT=new DefaultRedisScript<>("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return n",Long.class);
 public ApiRequestLimitFilter(StringRedisTemplate redis){this.redis=redis;}
 @Override protected void doFilterInternal(HttpServletRequest r,HttpServletResponse response,FilterChain chain)throws ServletException,IOException{
  String path=r.getRequestURI();if(!path.startsWith("/api/")){chain.doFilter(r,response);return;}
  if(r.getContentLengthLong()>9_000_000){reject(response,413,"요청 내용이 너무 커요.");return;}
  boolean auth=r.getMethod().equals("POST")&&Set.of("/api/auth/login","/api/auth/register","/api/service/deletion").contains(path);
  if(auth){try{String ip=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(r.getRemoteAddr().getBytes(StandardCharsets.UTF_8)));Long n=redis.execute(COUNT,List.of("auth-limit:{"+ip+"}:"+path),"900");if(n==null)throw new IllegalStateException();if(n>30){response.setHeader("Retry-After","900");reject(response,429,"요청이 많아요. 15분 뒤 다시 시도해 주세요.");return;}}catch(Exception e){reject(response,503,"본인 확인 서비스를 잠시 사용할 수 없어요. 다시 시도해 주세요.");return;}}
  chain.doFilter(r,response);
 }
 private void reject(HttpServletResponse response,int status,String message)throws IOException{response.setStatus(status);response.setContentType("application/json;charset=UTF-8");response.setHeader("Cache-Control","no-store");response.getWriter().write("{\"message\":\""+message+"\"}");}
}
