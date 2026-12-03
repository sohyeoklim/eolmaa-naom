package kr.jeongchongmu.auth.service;

import java.util.*;
import kr.jeongchongmu.legal.service.LegalService;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Published documents are test-only fixtures, never seeds for a production policy. */
final class ReleaseConsentFixture {
 static String attach(JdbcTemplate jdbc,String json){var mapper=new ObjectMapper();var body=(ObjectNode)mapper.readTree(json);
  if(jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE published=TRUE AND document_type IN ('terms','privacy')",Integer.class)<2){
   for(String type:List.of("terms","privacy","optional_profile"))jdbc.update("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,'Test document','Test fixture only',UTC_TIMESTAMP(6)-INTERVAL 1 DAY,TRUE,?,FALSE,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))",UUID.randomUUID().toString(),type,"test-only-"+UUID.randomUUID().toString().substring(0,8),!type.equals("optional_profile"));
   jdbc.update("INSERT INTO service_configuration(config_key,payload,updated_at) VALUES ('operator','{\"minimumAge\":14}',UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE config_key=config_key");
  }
  var docs=new LegalService(jdbc,mapper).current();body.set("consents",mapper.valueToTree(docs.stream().map(d->Map.of("documentId",d.get("id"),"accepted",true)).toList()));body.put("ageConfirmed",true);return mapper.writeValueAsString(body);
 }
}
