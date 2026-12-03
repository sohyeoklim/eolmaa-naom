package kr.jeongchongmu.global.exception;

import java.util.Map;
import kr.jeongchongmu.global.config.ServiceApi;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice(annotations=ServiceApi.class)
public class ServiceApiErrors {
 @ExceptionHandler(ResponseStatusException.class) public ResponseEntity<Map<String,String>> error(ResponseStatusException e){return ResponseEntity.status(e.getStatusCode()).body(Map.of("message",e.getReason()==null?"요청을 처리할 수 없어요.":e.getReason()));}
 @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class) public ResponseEntity<Map<String,String>> duplicate(){return ResponseEntity.status(409).body(Map.of("message","이미 등록된 버전 또는 요청이에요. 새로고침해 주세요."));}
}
