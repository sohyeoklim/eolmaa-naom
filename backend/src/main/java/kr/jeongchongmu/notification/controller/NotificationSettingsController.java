package kr.jeongchongmu.notification.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.notification.service.NotificationSettings;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class NotificationSettingsController {
 private final ServiceAccess access;
 private final NotificationSettings settings;
 public NotificationSettingsController(ServiceAccess access,NotificationSettings settings){this.access=access;this.settings=settings;}
 @GetMapping("/notification-settings") public Map<String,Object> settings(@RequestHeader(value="Authorization",required=false) String a){return settings.get(access.user(a));}
 @PostMapping("/notification-settings") public Map<String,Object> saveSettings(@RequestHeader(value="Authorization",required=false) String a,@RequestBody Map<String,Boolean> r){String user=access.user(a);settings.save(user,r);return settings.get(user);}
}
