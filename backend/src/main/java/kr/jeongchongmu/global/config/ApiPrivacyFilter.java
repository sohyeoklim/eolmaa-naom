package kr.jeongchongmu.global.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** 계정 응답을 브라우저 및 중간 캐시에 보관하지 않도록 한다. */
@Component
public class ApiPrivacyFilter extends OncePerRequestFilter {
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)
            throws ServletException,IOException {
        if(request.getRequestURI().startsWith("/api/")) {
            response.setHeader("Cache-Control","no-store");
            response.setHeader("Pragma","no-cache");
        }
        chain.doFilter(request,response);
    }
}
