package kr.jeongchongmu;

import java.util.Map;
import kr.jeongchongmu.auth.AuthService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@CrossOrigin(origins={"http://localhost:8081","http://127.0.0.1:8081","http://localhost:8082","http://127.0.0.1:8082","http://localhost:8083","http://127.0.0.1:8083"})
public class GroupNotificationsController {
    private final AuthService auth;
    private final GroupNotifications notifications;
    private final NotificationPush push;

    public GroupNotificationsController(AuthService auth, GroupNotifications notifications, NotificationPush push) {
        this.auth = auth;
        this.notifications = notifications;
        this.push = push;
    }

    private String user(String authorization) { return (String) auth.me(authorization).get("id"); }

    @GetMapping
    public Map<String, Object> list(@RequestHeader(value="Authorization", required=false) String authorization) {
        var result = new java.util.HashMap<>(notifications.list(user(authorization)));
        result.put("pushEnabled", push.enabled() && push.registered(auth.sessionHash(authorization)));
        return result;
    }

    public record ReadRequest(String id) {}
    @PostMapping("/read")
    public Map<String, Object> read(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody ReadRequest request) {
        notifications.markRead(user(authorization), request.id());
        return Map.of("ok", true);
    }

    public record DeviceRequest(boolean enabled, String token) {}
    @PostMapping("/device")
    public Map<String, Object> device(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody DeviceRequest request) {
        user(authorization);
        push.configure(auth.sessionHash(authorization), request.enabled(), request.token());
        return Map.of("ok", true);
    }
}
