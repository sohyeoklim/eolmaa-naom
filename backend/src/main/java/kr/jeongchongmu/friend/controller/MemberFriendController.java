package kr.jeongchongmu.friend.controller;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.friend.dto.FriendRequest;
import kr.jeongchongmu.friend.service.MemberFriendService;
import kr.jeongchongmu.friend.service.FriendEmailVerificationRequired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@ServiceApi
@RequestMapping("/api/member-friends")
public class MemberFriendController {
    private final AuthService auth;
    private final MemberFriendService friends;

    public MemberFriendController(AuthService auth, MemberFriendService friends) {
        this.auth = auth;
        this.friends = friends;
    }

    @GetMapping
    public Map<String, List<Map<String, String>>> list(@RequestHeader(value="Authorization", required=false) String authorization) {
        return friends.list(user(authorization));
    }

    @PostMapping("/requests")
    public Map<String, Object> request(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody FriendRequest request) {
        String userId = user(authorization);
        String outcome = friends.request(userId, request.email());
        var result = new java.util.LinkedHashMap<String, Object>(friends.list(userId));
        result.put("requestStatus", outcome);
        return result;
    }

    @PostMapping("/requests/{id}/{action:accept|decline|remove}")
    public Map<String, List<Map<String, String>>> act(@RequestHeader(value="Authorization", required=false) String authorization,
            @PathVariable String id, @PathVariable String action) {
        String userId = user(authorization);
        if (action.equals("remove")) friends.remove(userId, id);
        else friends.respond(userId, id, action.equals("accept"));
        return friends.list(userId);
    }

    private String user(String authorization) {
        return (String) auth.me(authorization).get("id");
    }

    @ExceptionHandler(FriendEmailVerificationRequired.class)
    public ResponseEntity<Map<String,String>> emailVerificationRequired(FriendEmailVerificationRequired error) {
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("code","EMAIL_VERIFICATION_REQUIRED","message",error.getReason()));
    }
}
