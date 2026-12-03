package kr.jeongchongmu.moderation.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.moderation.dto.BlockRequest;
import kr.jeongchongmu.moderation.dto.ModerationReportRequest;
import kr.jeongchongmu.moderation.service.ModerationService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class ModerationController {
 private final ServiceAccess access;
 private final ModerationService moderation;
 public ModerationController(ServiceAccess access,ModerationService moderation){this.access=access;this.moderation=moderation;}
 @GetMapping("/blocks") public List<Map<String,Object>> blocks(@RequestHeader(value="Authorization",required=false) String a){return moderation.blocks(access.user(a));}
 @PostMapping("/blocks") public Map<String,Boolean> block(@RequestHeader(value="Authorization",required=false) String a,@RequestBody BlockRequest r){String user=access.user(a);if(Boolean.TRUE.equals(r.remove()))moderation.unblock(user,r.targetId());else moderation.block(user,r.groupId(),r.memberId(),r.friendId());return Map.of("ok",true);}
 @GetMapping("/reports") public List<Map<String,Object>> reports(@RequestHeader(value="Authorization",required=false) String a){return moderation.reports(access.user(a));}
 @PostMapping("/reports") public Map<String,String> report(@RequestHeader(value="Authorization",required=false) String a,@RequestBody ModerationReportRequest r){return Map.of("id",moderation.report(access.user(a),r));}
}
