package kr.jeongchongmu.user.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.user.dto.ProfileImageRequest;
import kr.jeongchongmu.user.service.UserProfileService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class UserProfileController {
 private final ServiceAccess access;
 private final UserProfileService support;
 public UserProfileController(ServiceAccess access,UserProfileService support){this.access=access;this.support=support;}
 @GetMapping("/profile") public Map<String,Object> profile(@RequestHeader(value="Authorization",required=false) String a){return support.profile(a);}
 @PostMapping("/profile/image") public Map<String,Object> image(@RequestHeader(value="Authorization",required=false) String a,@RequestBody ProfileImageRequest r){String user=access.user(a);if(r.image()==null)support.removeImage(user);else support.image(user,r.image());return Map.of("ok",true);}
}
