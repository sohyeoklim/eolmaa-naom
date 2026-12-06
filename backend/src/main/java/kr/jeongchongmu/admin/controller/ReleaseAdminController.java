package kr.jeongchongmu.admin.controller;

import java.util.*;
import kr.jeongchongmu.admin.dto.AdminAnswerRequest;
import kr.jeongchongmu.admin.dto.ArticleRequest;
import kr.jeongchongmu.admin.dto.LegalDocumentRequest;
import kr.jeongchongmu.admin.dto.VersionPolicyRequest;
import kr.jeongchongmu.admin.service.ReleaseAdminService;
import kr.jeongchongmu.admin.service.ReleaseReadiness;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.moderation.service.ModerationService;
import kr.jeongchongmu.support.service.SupportService;
import kr.jeongchongmu.user.service.AccountLifecycleService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class ReleaseAdminController {
 private final ServiceAccess access;
 private final SupportService support;
 private final ReleaseAdminService admin;
 private final ModerationService moderation;
 private final AccountLifecycleService lifecycle;
 private final ReleaseReadiness readiness;
 public ReleaseAdminController(ServiceAccess access,SupportService support,ReleaseAdminService admin,ModerationService moderation,AccountLifecycleService lifecycle,ReleaseReadiness readiness){this.access=access;this.support=support;this.admin=admin;this.moderation=moderation;this.lifecycle=lifecycle;this.readiness=readiness;}
 @GetMapping("/admin/readiness") public Object readiness(@RequestHeader(value="Authorization",required=false) String a){String user=access.admin(a);access.audit(user,"release.readiness","configuration");return readiness.check();}
 @GetMapping("/version") public Object version(@RequestParam String platform,@RequestParam String current){return admin.version(platform,current);}
 @GetMapping("/admin") public Object dashboard(@RequestHeader(value="Authorization",required=false) String a){return admin.dashboard(access.admin(a));}
 @GetMapping("/admin/queue") public Object queue(@RequestHeader(value="Authorization",required=false) String a,@RequestParam String section,@RequestParam(required=false) String status,@RequestParam(required=false) String search,@RequestParam(required=false) String cursor,@RequestParam(defaultValue="30") int limit){return admin.queue(access.admin(a),section,status,search,cursor,limit);}
 @GetMapping("/admin/operator") public Object operator(@RequestHeader(value="Authorization",required=false) String a){return admin.configuration(access.admin(a),"operator");}
 @GetMapping("/admin/configuration/{key}") public Object configuration(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String key){return admin.configuration(access.admin(a),key);}
 @PostMapping({"/admin/articles","/admin/articles/{id}"}) public Object article(@RequestHeader(value="Authorization",required=false) String a,@PathVariable(required=false) String id,@RequestBody ArticleRequest r){return Map.of("id",admin.article(access.admin(a),id,r));}
 @PostMapping("/admin/articles/{id}/delete") public Object deleteArticle(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){admin.deleteArticle(access.admin(a),id);return Map.of("ok",true);}
 @PostMapping({"/admin/legal","/admin/legal/{id}"}) public Object document(@RequestHeader(value="Authorization",required=false) String a,@PathVariable(required=false) String id,@RequestBody LegalDocumentRequest r){return Map.of("id",admin.document(access.admin(a),id,r));}
 @PostMapping("/admin/configuration/{key}") public Object config(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String key,@RequestBody Map<String,Object> r){admin.configuration(access.admin(a),key,r);return Map.of("ok",true);}
 @GetMapping("/admin/tickets/{id}") public Object adminTicket(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){String user=access.admin(a);access.audit(user,"ticket.read",id);return support.ticket(user,id,true);}
 @PostMapping("/admin/tickets/{id}") public Object answer(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id,@RequestBody AdminAnswerRequest r){support.reply(access.admin(a),id,r.body(),r.status());return Map.of("ok",true);}
 @PostMapping("/admin/reports/{id}") public Object resolution(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id,@RequestBody AdminAnswerRequest r){moderation.resolve(access.admin(a),id,r.status(),r.body());return Map.of("ok",true);}
 @PostMapping("/admin/reports/{id}/redact") public Object redact(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){moderation.redact(access.admin(a),id);return Map.of("ok",true);}
 @PostMapping("/admin/deletions/{id}") public Object deletionProgress(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id,@RequestBody AdminAnswerRequest r){lifecycle.progress(access.admin(a),id,r.body());return Map.of("ok",true);}
 @PostMapping("/admin/version/{platform}") public Object version(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String platform,@RequestBody VersionPolicyRequest r){admin.version(access.admin(a),platform,r);return Map.of("ok",true);}
}
