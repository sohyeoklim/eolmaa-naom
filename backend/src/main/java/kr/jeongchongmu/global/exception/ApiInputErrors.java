package kr.jeongchongmu.global.exception;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Avoid the default resolver echoing malformed submitted values into warning logs. */
@RestControllerAdvice
public class ApiInputErrors {
 @ExceptionHandler({org.springframework.http.converter.HttpMessageNotReadableException.class,org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,org.springframework.web.bind.MissingServletRequestParameterException.class})
 public ResponseEntity<Map<String,String>> invalid(Exception ignored){return ResponseEntity.badRequest().body(Map.of("message","요청 형식과 필수 입력을 확인해 주세요."));}
}
