package kr.jeongchongmu.ledger.controller;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.config.ServiceApi;
import kr.jeongchongmu.ledger.dto.*;
import kr.jeongchongmu.ledger.service.LedgerService;
import org.springframework.web.bind.annotation.*;

@RestController
@ServiceApi
@RequestMapping("/api/ledger/entries")
public class LedgerController {
    private final AuthService auth;
    private final LedgerService ledger;
    public LedgerController(AuthService auth, LedgerService ledger) { this.auth = auth; this.ledger = ledger; }

    @GetMapping
    public Map<String, List<LedgerEntry>> list(@RequestHeader(value="Authorization", required=false) String authorization, @RequestParam String month) {
        return Map.of("items", ledger.month(user(authorization), month));
    }
    @GetMapping("/{id}")
    public LedgerEntry get(@RequestHeader(value="Authorization", required=false) String authorization, @PathVariable String id) {
        return ledger.get(user(authorization), id);
    }
    @PostMapping
    public LedgerEntry create(@RequestHeader(value="Authorization", required=false) String authorization, @RequestBody LedgerEntryRequest request) {
        return ledger.create(user(authorization), request);
    }
    @PostMapping("/{id}")
    public LedgerEntry update(@RequestHeader(value="Authorization", required=false) String authorization, @PathVariable String id, @RequestBody LedgerEntryRequest request) {
        return ledger.update(user(authorization), id, request);
    }
    @PostMapping("/{id}/delete")
    public Map<String, Boolean> delete(@RequestHeader(value="Authorization", required=false) String authorization, @PathVariable String id, @RequestBody LedgerDeleteRequest request) {
        ledger.delete(user(authorization), id, request);
        return Map.of("deleted", true);
    }
    private String user(String authorization) { return (String) auth.me(authorization).get("id"); }
}
