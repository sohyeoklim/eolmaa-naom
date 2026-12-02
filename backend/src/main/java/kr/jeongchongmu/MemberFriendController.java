package kr.jeongchongmu;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.AuthService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/member-friends")
@CrossOrigin(origins={"http://localhost:8081","http://127.0.0.1:8081","http://localhost:8082","http://127.0.0.1:8082","http://localhost:8083","http://127.0.0.1:8083"})
public class MemberFriendController {
    private final AuthService auth;
    private final MemberFriendService friends;

    public MemberFriendController(AuthService auth, MemberFriendService friends) {
        this.auth = auth;
        this.friends = friends;
    }

    public record FriendRequest(String memberCode) {}

    @GetMapping
    public Map<String, List<Map<String, String>>> list(@RequestHeader(value="Authorization", required=false) String authorization) {
        return friends.list(user(authorization));
    }

    @PostMapping("/requests")
    public Map<String, List<Map<String, String>>> request(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody FriendRequest request) {
        String userId = user(authorization);
        friends.request(userId, request.memberCode());
        return friends.list(userId);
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
}
