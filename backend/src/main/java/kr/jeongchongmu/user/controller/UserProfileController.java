package kr.jeongchongmu.user.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.user.service.UserProfileService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class UserProfileController {
 private final UserProfileService support;
 public UserProfileController(UserProfileService support){this.support=support;}
 @GetMapping("/profile") public Map<String,Object> profile(@RequestHeader(value="Authorization",required=false) String a){return support.profile(a);}
}
