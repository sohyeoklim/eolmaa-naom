package kr.jeongchongmu.legal.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.legal.dto.ConsentRequest;
import kr.jeongchongmu.legal.service.LegalService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class LegalController {
 private final ServiceAccess access;
 private final LegalService legal;
 public LegalController(ServiceAccess access,LegalService legal){this.access=access;this.legal=legal;}
 @GetMapping("/legal") public Map<String,Object> documents(){var docs=legal.current();return Map.of("documents",legal.registrationDocuments(),"operator",legal.operator(),"registrationReady",docs.stream().anyMatch(d->"terms".equals(d.get("type")))&&docs.stream().anyMatch(d->"privacy".equals(d.get("type"))));}
 @GetMapping("/legal/{type}") public Map<String,Object> document(@PathVariable String type,@RequestParam(required=false) String version){return legal.document(type,version);}
 @GetMapping("/consents") public Map<String,Object> consents(@RequestHeader(value="Authorization",required=false) String a){return legal.consentStatus(access.user(a));}
 @PostMapping("/consents") public Map<String,Object> consent(@RequestHeader(value="Authorization",required=false) String a,@RequestBody ConsentRequest r){String user=access.user(a);legal.accept(user,r.consents());return legal.consentStatus(user);}
}
