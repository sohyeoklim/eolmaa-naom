package kr.jeongchongmu.group.controller;

import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.group.dto.DisconnectDecision;
import kr.jeongchongmu.group.service.GroupDisconnectService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/shared-groups/{groupId}/disconnect-requests")
public class GroupDisconnectController {
    private final AuthService auth;
    private final GroupDisconnectService service;
    public GroupDisconnectController(AuthService auth,GroupDisconnectService service) { this.auth=auth;this.service=service; }
    private String user(String authorization) { return (String)auth.me(authorization).get("id"); }
    @GetMapping public Map<String,Object> list(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String groupId) { return service.list(user(authorization),groupId); }
    @PostMapping public Map<String,Object> request(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String groupId) { return service.request(user(authorization),groupId); }
    @PostMapping("/{id}/decision") public Map<String,Object> decide(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String groupId,@PathVariable String id,@RequestBody DisconnectDecision request) { return service.decide(user(authorization),groupId,id,request.approve()); }
}
