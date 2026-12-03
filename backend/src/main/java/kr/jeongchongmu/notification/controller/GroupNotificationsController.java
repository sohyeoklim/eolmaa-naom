package kr.jeongchongmu.notification.controller;

import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.notification.dto.NotificationDeviceRequest;
import kr.jeongchongmu.notification.dto.NotificationReadRequest;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.notification.service.NotificationPush;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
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

    @PostMapping("/read")
    public Map<String, Object> read(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody NotificationReadRequest request) {
        notifications.markRead(user(authorization), request.id());
        return Map.of("ok", true);
    }

    @PostMapping("/device")
    public Map<String, Object> device(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody NotificationDeviceRequest request) {
        user(authorization);
        push.configure(auth.sessionHash(authorization), request.enabled(), request.token());
        return Map.of("ok", true);
    }
}
