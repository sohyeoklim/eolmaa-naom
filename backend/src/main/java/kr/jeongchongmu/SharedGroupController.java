package kr.jeongchongmu;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.AuthService;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/shared-groups")
@CrossOrigin(origins={"http://localhost:8081","http://127.0.0.1:8081","http://localhost:8082","http://127.0.0.1:8082","http://localhost:8083","http://127.0.0.1:8083"})
public class SharedGroupController {
    private final AuthService auth;
    private final SharedGroupService service;
    public SharedGroupController(AuthService auth,SharedGroupService service) { this.auth=auth;this.service=service; }
    private String user(String authorization) { return (String)auth.me(authorization).get("id"); }
    public record InviteRequest(String eventId,String ownerMemberId,String memberId,String recipientId) {}
    public record IssueJoinLinkRequest(String eventId, String ownerMemberId, List<String> memberIds) {}
    public record JoinLinkRequest(String token, String memberId) {}
    @GetMapping public Map<String,Object> list(@RequestHeader(value="Authorization",required=false) String authorization) { return service.list(user(authorization)); }
    @GetMapping("/{id}") public JsonNode detail(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id) { return service.detail(user(authorization),id); }
    @PostMapping("/invitations") public Map<String,Object> invite(@RequestHeader(value="Authorization",required=false) String authorization,@RequestBody InviteRequest request) { return service.invite(user(authorization),request.eventId(),request.ownerMemberId(),request.memberId(),request.recipientId()); }
    @PostMapping("/invitations/{id}/accept") public Map<String,Object> accept(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id) { return service.respond(user(authorization),id,true); }
    @PostMapping("/invitations/{id}/decline") public Map<String,Object> decline(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id) { return service.respond(user(authorization),id,false); }
    @PostMapping("/{groupId}/invitations/{id}/revoke") public Map<String,Object> revoke(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String groupId,@PathVariable String id) { service.revoke(user(authorization),groupId,id);return Map.of("ok",true); }
    @PostMapping("/{groupId}/members/{id}/remove") public Map<String,Object> remove(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String groupId,@PathVariable String id) { service.removeMember(user(authorization),groupId,id);return Map.of("ok",true); }
    @PostMapping("/join-links")
    public Map<String, Object> issueLink(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody IssueJoinLinkRequest request) {
        return service.issueJoinLink(user(authorization), request.eventId(), request.ownerMemberId(), request.memberIds());
    }
    @PostMapping("/join-links/{eventId}/revoke")
    public Map<String, Object> revokeLink(@RequestHeader(value="Authorization", required=false) String authorization, @PathVariable String eventId) {
        service.revokeJoinLink(user(authorization), eventId);
        return Map.of("ok", true);
    }
    @PostMapping("/join-links/preview")
    public Map<String, Object> previewLink(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody JoinLinkRequest request) {
        return service.previewJoinLink(user(authorization), request.token());
    }
    @PostMapping("/join-links/claim")
    public Map<String, Object> claimLink(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody JoinLinkRequest request) {
        return service.claimJoinLink(user(authorization), request.token(), request.memberId());
    }
}
