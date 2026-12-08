package kr.jeongchongmu.legal.controller;

import java.nio.charset.StandardCharsets;
import java.util.*;
import kr.jeongchongmu.legal.service.LegalService;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

@Controller
public class PublicServiceController {
 private final LegalService legal;
 public PublicServiceController(LegalService legal){this.legal=legal;}
 private ResponseEntity<String> html(String body,String nonce){return ResponseEntity.ok().contentType(new MediaType("text","html",StandardCharsets.UTF_8)).header("Cache-Control","no-store").header("X-Content-Type-Options","nosniff").header("Referrer-Policy","no-referrer").header("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'").body(body);}
 static String esc(Object s){return HtmlUtils.htmlEscape(String.valueOf(s),"UTF-8");}
 @GetMapping(value={"/public/terms","/public/privacy"},produces="text/html;charset=UTF-8")
 public ResponseEntity<String> document(jakarta.servlet.http.HttpServletRequest request,@RequestParam(required=false) String version){String type=request.getRequestURI().endsWith("terms")?"terms":"privacy";var d=legal.document(type,version);
  String body="<!doctype html><html lang=\"ko\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>얼마 나옴 · "+esc(d.get("title"))+"</title><style>body{font:16px/1.8 system-ui;max-width:760px;margin:40px auto;padding:20px;color:#243b36}pre{white-space:pre-wrap;font:inherit}a{color:#157c61}</style><h1>얼마 나옴 · "+esc(d.get("title"))+"</h1><p>버전 "+esc(d.get("version"))+" · "+(Boolean.TRUE.equals(d.get("testDocument"))?"개발 테스트용 · 정식 정책 미확정":Boolean.TRUE.equals(d.get("published"))?"시행 "+esc(d.get("effectiveAt")):"미시행 검토 초안 · 출시 전 확정 필요")+"</p><pre>"+esc(d.get("body"))+"</pre><p><a href=\"/public/terms\">이용약관</a> · <a href=\"/public/privacy\">개인정보 처리방침</a> · <a href=\"/public/delete-account\">계정 삭제 요청</a></p></html>";return html(body,UUID.randomUUID().toString());}
 @GetMapping(value="/public/delete-account",produces="text/html;charset=UTF-8") public ResponseEntity<String> deletion() throws java.io.IOException {
  String nonce=UUID.randomUUID().toString();return html(new ClassPathResource("public-account-deletion.html").getContentAsString(StandardCharsets.UTF_8).replace("__NONCE__",nonce),nonce);
 }
}
