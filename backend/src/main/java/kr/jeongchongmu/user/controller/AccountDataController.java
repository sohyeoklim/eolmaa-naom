package kr.jeongchongmu.user.controller;

import java.util.Map;
import kr.jeongchongmu.user.dto.AccountDataSaveRequest;
import kr.jeongchongmu.user.service.AccountDataService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/account-data")
public class AccountDataController {
    private final AccountDataService service;
    public AccountDataController(AccountDataService service) { this.service=service; }

    @GetMapping
    public Map<String,Object> get(@RequestHeader(value="Authorization",required=false) String authorization) {
        return service.get(authorization);
    }

    @PostMapping
    public Map<String,Object> save(@RequestHeader(value="Authorization",required=false) String authorization,@RequestBody AccountDataSaveRequest request) {
        return service.save(authorization,request);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> error(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message",e.getReason()==null?"기록을 저장하지 못했어요.":e.getReason()));
    }
}
