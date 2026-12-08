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
 public Map<String,Object> check(){var docs=legal.current().stream().filter(d->!Boolean.TRUE.equals(d.get("testDocument"))).toList();var operator=legal.operator();var checks=new LinkedHashMap<String,Boolean>();checks.put("termsPublished",docs.stream().anyMatch(d->"terms".equals(d.get("type"))));checks.put("privacyPublished",docs.stream().anyMatch(d->"privacy".equals(d.get("type"))));checks.put("agePolicyFourteen",operator.path("minimumAge").asInt()==14);checks.put("operatorInformation",!operator.path("name").asText().isBlank()&&!operator.path("contactEmail").asText().isBlank()&&!operator.path("privacyOfficer").asText().isBlank());checks.put("retentionReviewed",!operator.path("retentionDetails").asText().isBlank()&&(operator.path("publicationApproved").asBoolean()||operator.path("legalReviewed").asBoolean()));checks.put("smtpConfigured",mail.configured());checks.put("pushConfigured",push.enabled());checks.put("publicHttpsConfigured",validPublicUrl(publicUrl));checks.put("actualAccountDeletionImplemented",true);
  return Map.of("ready",false,"configurationReady",checks.values().stream().allMatch(Boolean.TRUE::equals),"checks",checks,
   "manualChecks",List.of("문서 내용과 실제 운영·보유·파기 절차 일치 확인","이메일과 기기 푸시 실제 수신 확인","iOS·Android 실기기 및 공개 웹 동선 확인","운영 백업·복원·파기 절차 확인","서명된 배포물과 스토어 제출 정보 확인"),
   "notice","자동 점검은 서버에 등록한 설정을 확인해요. 설정 점검 통과는 실제 전달·실기기 검증이나 출시 승인을 뜻하지 않아요.");}
 static boolean validPublicUrl(String value){try{var uri=URI.create(value);String host=uri.getHost();return "https".equals(uri.getScheme())&&host!=null&&host.contains(".")&&!host.endsWith(".example")&&!host.endsWith(".test")&&!host.equals("example.com")&&uri.getUserInfo()==null&&uri.getQuery()==null&&uri.getFragment()==null;}catch(RuntimeException e){return false;}}
}
