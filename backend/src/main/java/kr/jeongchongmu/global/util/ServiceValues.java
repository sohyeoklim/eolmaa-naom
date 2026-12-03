package kr.jeongchongmu.global.util;

import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class ServiceValues {
 private ServiceValues() {}
 public static LocalDateTime now(){return LocalDateTime.now(ZoneOffset.UTC);}
 public static String id(){return UUID.randomUUID().toString();}
 public static boolean bool(Object value){return Boolean.TRUE.equals(value)||value instanceof Number n&&n.intValue()!=0;}
 public static ResponseStatusException error(HttpStatus status,String message){return new ResponseStatusException(status,message);}
 public static String text(String value,int max,String label){String s=value==null?"":value.trim();if(s.isBlank()||s.length()>max)throw error(HttpStatus.BAD_REQUEST,label+"을(를) 확인해 주세요.");return s;}
 public static String time(Object value){return value==null?null:(value instanceof java.sql.Timestamp t?t.toLocalDateTime():(LocalDateTime)value).atOffset(ZoneOffset.UTC).toString();}
}
