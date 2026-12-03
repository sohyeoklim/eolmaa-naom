package kr.jeongchongmu.support.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.support.dto.SupportTicketRequest;
import kr.jeongchongmu.support.service.SupportService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class SupportController {
 private final ServiceAccess access;
 private final SupportService support;
 public SupportController(ServiceAccess access,SupportService support){this.access=access;this.support=support;}
 @GetMapping("/articles") public List<Map<String,Object>> articles(@RequestParam String type,@RequestParam(required=false) String category,@RequestParam(required=false) String search){return support.articles(type,category,search);}
 @GetMapping("/articles/{id}") public Map<String,Object> article(@PathVariable String id){return support.article(id);}
 @GetMapping("/tickets") public List<Map<String,Object>> tickets(@RequestHeader(value="Authorization",required=false) String a){return support.tickets(access.user(a));}
 @PostMapping("/tickets") public Map<String,String> ticket(@RequestHeader(value="Authorization",required=false) String a,@RequestBody SupportTicketRequest r){return Map.of("id",support.createTicket(access.user(a),r));}
 @GetMapping("/tickets/{id}") public Map<String,Object> ticket(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){return support.ticket(access.user(a),id,false);}
}
