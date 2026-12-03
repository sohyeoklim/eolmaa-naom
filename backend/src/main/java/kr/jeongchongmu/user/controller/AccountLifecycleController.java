package kr.jeongchongmu.user.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.user.dto.AccountDeletionRequest;
import kr.jeongchongmu.user.service.AccountLifecycleService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class AccountLifecycleController {
 private final ServiceAccess access;
 private final AccountLifecycleService lifecycle;
 public AccountLifecycleController(ServiceAccess access,AccountLifecycleService lifecycle){this.access=access;this.lifecycle=lifecycle;}
 @GetMapping("/deletion") public Map<String,Object> deletion(@RequestHeader(value="Authorization",required=false) String a){return lifecycle.preview(access.user(a));}
 @PostMapping("/deletion") public Map<String,Object> delete(@RequestHeader(value="Authorization",required=false) String a,@RequestBody AccountDeletionRequest r){return lifecycle.request(a,r);}
}
