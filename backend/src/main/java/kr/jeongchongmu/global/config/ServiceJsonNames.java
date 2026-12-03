package kr.jeongchongmu.global.config;

import java.util.*;
import kr.jeongchongmu.notification.service.NotificationSettings;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.*;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/** The new service endpoints follow existing camelCase JSON. Notification category IDs remain stable. */
@RestControllerAdvice(annotations=ServiceApi.class)
public class ServiceJsonNames implements ResponseBodyAdvice<Object> {
 public boolean supports(MethodParameter returnType,Class<? extends HttpMessageConverter<?>> type){return true;}
 public Object beforeBodyWrite(Object body,MethodParameter type,MediaType media,Class<? extends HttpMessageConverter<?>> converter,ServerHttpRequest request,ServerHttpResponse response){return convert(body);}
 private Object convert(Object value){if(value instanceof Map<?,?> map){var result=new LinkedHashMap<String,Object>();for(var entry:map.entrySet()){String key=String.valueOf(entry.getKey());if(!NotificationSettings.FIELDS.contains(key)){var name=new StringBuilder();boolean upper=false;for(char c:key.toCharArray()){if(c=='_'){upper=true;continue;}name.append(upper?Character.toUpperCase(c):c);upper=false;}key=name.toString();}result.put(key,convert(entry.getValue()));}return result;}if(value instanceof List<?> list)return list.stream().map(this::convert).toList();return value;}
}
