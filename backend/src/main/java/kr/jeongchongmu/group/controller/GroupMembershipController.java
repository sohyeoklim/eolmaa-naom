package kr.jeongchongmu.group.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.group.dto.GroupTransferRequest;
import kr.jeongchongmu.group.service.GroupMembershipService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class GroupMembershipController {
 private final ServiceAccess access;
 private final GroupMembershipService groups;
 public GroupMembershipController(ServiceAccess access,GroupMembershipService groups){this.access=access;this.groups=groups;}
 @GetMapping("/groups/archive") public Object archives(@RequestHeader(value="Authorization",required=false) String a){return groups.archives(access.user(a));}
 @GetMapping("/groups/{id}/successors") public Object successors(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){return groups.successors(access.user(a),id);}
 @PostMapping("/groups/{id}/leave") public Object leave(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id){groups.leave(access.user(a),id);return Map.of("ok",true);}
 @PostMapping("/groups/{id}/transfer") public Object transfer(@RequestHeader(value="Authorization",required=false) String a,@PathVariable String id,@RequestBody GroupTransferRequest r){groups.transfer(access.user(a),id,r.memberId());return Map.of("ok",true);}
}
