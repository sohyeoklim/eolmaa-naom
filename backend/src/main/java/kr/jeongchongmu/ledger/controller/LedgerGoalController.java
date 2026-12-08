package kr.jeongchongmu.ledger.controller;

import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.ledger.dto.LedgerGoalRequest;
import kr.jeongchongmu.ledger.service.LedgerGoalService;
import org.springframework.web.bind.annotation.*;

@RestController
@ServiceApi
@RequestMapping("/api/ledger/goals")
public class LedgerGoalController {
    private final AuthService auth;private final LedgerGoalService goals;
    public LedgerGoalController(AuthService auth,LedgerGoalService goals){this.auth=auth;this.goals=goals;}
    @GetMapping public Map<String,Object> get(@RequestHeader(value="Authorization",required=false) String authorization,@RequestParam String month){return goals.get((String)auth.me(authorization).get("id"),month);}
    @PostMapping("/{month}") public Map<String,Object> save(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String month,@RequestBody LedgerGoalRequest request){return goals.save((String)auth.me(authorization).get("id"),month,request);}
}
