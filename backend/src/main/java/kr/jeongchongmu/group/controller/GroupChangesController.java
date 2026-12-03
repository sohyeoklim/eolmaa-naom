package kr.jeongchongmu.group.controller;

import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.group.service.GroupChangeStream;
import kr.jeongchongmu.group.service.SharedGroupService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/shared-groups/{id}")
public class GroupChangesController {
    private final AuthService auth;
    private final SharedGroupService groups;
    private final GroupChangeStream streams;
    public GroupChangesController(AuthService auth,SharedGroupService groups,GroupChangeStream streams) { this.auth=auth;this.groups=groups;this.streams=streams; }

    @GetMapping(value="/events",produces=MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> events(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id) {
        return ResponseEntity.ok().header("Cache-Control","no-store, no-transform").header("X-Accel-Buffering","no").body(streams.open(authorization,id));
    }

    @GetMapping("/version")
    public Map<String,String> version(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id) {
        var snapshot=groups.changeSnapshot((String)auth.me(authorization).get("id"),id);
        return Map.of("groupId",id,"version",snapshot.version());
    }
}
