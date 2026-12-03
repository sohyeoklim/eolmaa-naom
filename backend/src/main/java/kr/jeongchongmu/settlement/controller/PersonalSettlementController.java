package kr.jeongchongmu.settlement.controller;

import java.util.*;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.settlement.service.PersonalSettlementService;
import org.springframework.web.bind.annotation.*;

@ServiceApi
@RestController
@RequestMapping("/api/service")
public class PersonalSettlementController {
 private final ServiceAccess access;
 private final PersonalSettlementService settlements;
 public PersonalSettlementController(ServiceAccess access,PersonalSettlementService settlements){this.access=access;this.settlements=settlements;}
 @GetMapping("/settlements") public Object settlements(@RequestHeader(value="Authorization",required=false) String a){return settlements.overview(access.user(a));}
}
