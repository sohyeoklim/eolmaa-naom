package kr.jeongchongmu.admin.service;

import java.net.URI;
import java.util.*;
import kr.jeongchongmu.auth.service.AuthEmailSender;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.notification.service.NotificationPush;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class ReleaseReadiness {
 private final LegalService legal;private final AuthEmailSender mail;private final NotificationPush push;private final String publicUrl;
 public ReleaseReadiness(LegalService legal,AuthEmailSender mail,NotificationPush push,@Value("${JEONGCHONGMU_PUBLIC_BASE_URL:}") String publicUrl){this.legal=legal;this.mail=mail;this.push=push;this.publicUrl=publicUrl;}
 public Map<String,Object> check(){var docs=legal.current();var operator=legal.operator();var checks=new LinkedHashMap<String,Boolean>();checks.put("termsPublished",docs.stream().anyMatch(d->"terms".equals(d.get("type"))));checks.put("privacyPublished",docs.stream().anyMatch(d->"privacy".equals(d.get("type"))));checks.put("agePolicyFourteen",operator.path("minimumAge").asInt()==14);checks.put("operatorInformation",!operator.path("name").asText().isBlank()&&!operator.path("contactEmail").asText().isBlank()&&!operator.path("privacyOfficer").asText().isBlank());checks.put("retentionReviewed",!operator.path("retentionDetails").asText().isBlank()&&operator.path("legalReviewed").asBoolean());checks.put("smtpConfigured",mail.configured());checks.put("pushConfigured",push.enabled());checks.put("publicHttpsConfigured",validPublicUrl(publicUrl));checks.put("actualAccountDeletionImplemented",true);
  return Map.of("ready",false,"checks",checks,"notice","설정 상태 점검이며 법률 검토·실제 메일/푸시 전달·실기기 QA·스토어 심사를 대체하지 않아요. 총무 지정 인계·정산 기록 보관·실제 계정 삭제를 제공해요. 기록 보유 기간과 공개 정책은 별도 검토가 필요해요.");}
 static boolean validPublicUrl(String value){try{var uri=URI.create(value);String host=uri.getHost();return "https".equals(uri.getScheme())&&host!=null&&host.contains(".")&&!host.endsWith(".example")&&!host.endsWith(".test")&&!host.equals("example.com")&&uri.getUserInfo()==null&&uri.getQuery()==null&&uri.getFragment()==null;}catch(RuntimeException e){return false;}}
}
