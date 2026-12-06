package kr.jeongchongmu.ledger.controller;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.ledger.dto.LedgerEntry;
import kr.jeongchongmu.ledger.service.LedgerService;
import org.springframework.web.bind.annotation.*;

@RestController
@ServiceApi
@RequestMapping("/api/ledger/spending")
public class LedgerSpendingController {
    private final AuthService auth;
    private final LedgerService ledger;
    public LedgerSpendingController(AuthService auth, LedgerService ledger) { this.auth=auth; this.ledger=ledger; }

    @GetMapping
    public Map<String, List<LedgerEntry>> list(@RequestHeader(value="Authorization", required=false) String authorization,
            @RequestParam(required=false) String start, @RequestParam String end) {
        return Map.of("items", ledger.spending((String)auth.me(authorization).get("id"), start, end));
    }
}
