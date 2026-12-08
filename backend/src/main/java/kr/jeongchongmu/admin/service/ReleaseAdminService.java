package kr.jeongchongmu.admin.service;

import java.time.*;
import java.util.*;
import kr.jeongchongmu.admin.dto.ArticleRequest;
import kr.jeongchongmu.admin.dto.LegalDocumentRequest;
import kr.jeongchongmu.admin.dto.VersionPolicyRequest;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.legal.service.TestLegalDocuments;
import kr.jeongchongmu.notification.service.NotificationPush;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Service
public class ReleaseAdminService {
 private final JdbcTemplate jdbc;private final ServiceAccess access;private final ObjectMapper mapper;private final NotificationPush push;
 public ReleaseAdminService(JdbcTemplate jdbc,ServiceAccess access,ObjectMapper mapper,NotificationPush push){this.jdbc=jdbc;this.access=access;this.mapper=mapper;this.push=push;}
 public Map<String,Object> dashboard(String admin){access.audit(admin,"dashboard.read","support");return Map.of(
  "articles",jdbc.queryForList("SELECT * FROM support_article ORDER BY created_at DESC LIMIT 200"),
  "documents",jdbc.queryForList("SELECT * FROM legal_document ORDER BY created_at DESC"),
  "tickets",jdbc.queryForList("SELECT id,ticket_type,title,status,created_at FROM support_ticket ORDER BY created_at DESC LIMIT 200"),
  "reports",jdbc.queryForList("SELECT id,group_id,member_id,expense_id,reason,detail,context_json,status,resolution,created_at FROM moderation_report ORDER BY created_at DESC LIMIT 200"),
  "deletions",jdbc.queryForList("SELECT id,status,requested_at,result_message FROM account_deletion_request ORDER BY requested_at DESC LIMIT 200"),
  "versions",jdbc.queryForList("SELECT * FROM app_version_policy"),
  "audit",jdbc.queryForList("SELECT action,target_id,created_at FROM admin_audit ORDER BY created_at DESC LIMIT 100"));}

 public Map<String,Object> queue(String admin,String section,String status,String search,String cursor,int limit){
  if(limit<1||limit>100)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"한 번에 1~100건을 조회할 수 있어요.");
  String table,columns,date,searchColumns,statusColumn=null;Set<String> statuses=Set.of();
  switch(section){
   case "articles"->{table="support_article";columns="*";date="created_at";searchColumns="title,body";statusColumn="published";statuses=Set.of("published","draft");}
   case "documents"->{table="legal_document";columns="*";date="created_at";searchColumns="title,version";statusColumn="published";statuses=Set.of("published","draft");}
   case "tickets"->{table="support_ticket";columns="id,ticket_type,title,status,created_at,updated_at";date="created_at";searchColumns="title,id,contact";statusColumn="status";statuses=Set.of("received","processing","answered");}
   case "reports"->{table="moderation_report";columns="id,group_id,member_id,expense_id,reason,detail,context_json,status,resolution,created_at";date="created_at";searchColumns="id,group_id,detail";statusColumn="status";statuses=Set.of("received","processing","resolved");}
   case "deletions"->{table="account_deletion_request";columns="id,status,requested_at,result_message";date="requested_at";searchColumns="id,result_message";statusColumn="status";statuses=Set.of("received","processing","completed");}
   case "audit"->{table="admin_audit";columns="id,admin_id,action,target_id,created_at";date="created_at";searchColumns="action,target_id,admin_id";}
   default->throw ServiceValues.error(HttpStatus.BAD_REQUEST,"운영 목록 종류를 확인해 주세요.");
  }
  String sql="SELECT "+columns+" FROM "+table+" WHERE 1=1";var args=new ArrayList<Object>();
  if(status!=null&&!status.isBlank()){if(!statuses.contains(status))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"조회 상태를 확인해 주세요.");sql+=" AND "+statusColumn+"=?";args.add(Set.of("articles","documents").contains(section)?status.equals("published"):status);}
  if(search!=null&&!search.isBlank()){String term=ServiceValues.text(search,100,"검색어").replace("%","").replace("_","");String[] fields=searchColumns.split(",");sql+=" AND ("+String.join(" OR ",Arrays.stream(fields).map(f->f+" LIKE ?").toList())+")";for(String ignored:fields)args.add("%"+term+"%");}
  if(cursor!=null&&!cursor.isBlank())try{String[] parts=new String(Base64.getUrlDecoder().decode(cursor),java.nio.charset.StandardCharsets.UTF_8).split("\\|",-1);if(parts.length!=2||!parts[1].matches("[a-f0-9-]{36}"))throw new IllegalArgumentException();LocalDateTime time=LocalDateTime.parse(parts[0]);sql+=" AND ("+date+"<? OR ("+date+"=? AND id<?))";args.add(time);args.add(time);args.add(parts[1]);}catch(RuntimeException e){throw ServiceValues.error(HttpStatus.BAD_REQUEST,"페이지 위치가 올바르지 않아요. 처음부터 다시 조회해 주세요.");}
  args.add(limit+1);var rows=jdbc.queryForList(sql+" ORDER BY "+date+" DESC,id DESC LIMIT ?",args.toArray());String next=null;
  if(rows.size()>limit){rows.removeLast();var last=rows.getLast();Object value=last.get(date);LocalDateTime time=value instanceof java.sql.Timestamp t?t.toLocalDateTime():(LocalDateTime)value;next=Base64.getUrlEncoder().withoutPadding().encodeToString((time+"|"+last.get("id")).getBytes(java.nio.charset.StandardCharsets.UTF_8));}
  access.audit(admin,"queue.read",section);var result=new LinkedHashMap<String,Object>();result.put("items",rows);result.put("nextCursor",next);result.put("limit",limit);return result;
 }
 @Transactional public String article(String admin,String id,ArticleRequest r){
  if(r==null||r.type()==null||!Set.of("notice","faq").contains(r.type()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"게시글 종류를 확인해 주세요.");
  String title=ServiceValues.text(r.title(),160,"제목"),body=ServiceValues.text(r.body(),20000,"본문"),category=ServiceValues.text(r.category(),40,"분류");
  if(id!=null)jdbc.queryForList("SELECT id FROM support_article WHERE id=? FOR UPDATE",String.class,id);
  if(id==null){id=ServiceValues.id();jdbc.update("INSERT INTO support_article(id,article_type,title,body,category,sort_order,pinned,published,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",id,r.type(),title,body,category,r.order()==null?0:r.order(),r.pinned(),r.published(),ServiceValues.now(),ServiceValues.now());}
  else if(jdbc.update("UPDATE support_article SET article_type=?,title=?,body=?,category=?,sort_order=?,pinned=?,published=?,updated_at=? WHERE id=?",r.type(),title,body,category,r.order()==null?0:r.order(),r.pinned(),r.published(),ServiceValues.now(),id)==0)throw ServiceValues.error(HttpStatus.NOT_FOUND,"게시글을 찾을 수 없어요.");
  if(r.type().equals("notice")&&r.published())notice(id,title);
  access.audit(admin,"article.save",id);return id;
 }
 private void notice(String id,String title){var now=ServiceValues.now();String event="notice:"+id;
  jdbc.update("""
   INSERT INTO account_notification(id,user_id,kind,title,body,event_id,created_at)
   SELECT UUID(),u.id,'service_notice',?,'공지사항에서 자세한 내용을 확인해 주세요.',?,?
   FROM `user` u LEFT JOIN user_notification_setting p ON p.user_id=u.id
   WHERE u.deleted_at IS NULL AND COALESCE(p.service_notice,TRUE)=TRUE
   AND NOT EXISTS (SELECT 1 FROM account_notification n WHERE n.user_id=u.id AND n.kind='service_notice' AND n.event_id=?)
   """,title.substring(0,Math.min(100,title.length())),event,now,event);
  if(push.enabled())jdbc.update("""
   INSERT IGNORE INTO notification_push(notification_id,token,next_at)
   SELECT n.id,d.token,? FROM account_notification n JOIN auth_session s ON s.user_id=n.user_id AND s.expires_at>?
   JOIN notification_device d ON d.session_hash=s.token_hash WHERE n.kind='service_notice' AND n.event_id=? AND n.created_at=?
   """,now,now,event,now);
 }
 @Transactional public void deleteArticle(String admin,String id){jdbc.update("DELETE FROM support_article WHERE id=?",id);access.audit(admin,"article.delete",id);}

 @Transactional public String document(String admin,String id,LegalDocumentRequest r){
  if(r==null||r.type()==null||!Set.of("terms","privacy","optional_profile").contains(r.type()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"약관 종류를 확인해 주세요.");
  String version=ServiceValues.text(r.version(),40,"버전"),title=ServiceValues.text(r.title(),160,"제목"),body=ServiceValues.text(r.body(),100000,"본문");LocalDateTime effective=null;
  if(TestLegalDocuments.VERSION.equals(version)||id!=null&&jdbc.queryForObject("SELECT COUNT(*) FROM legal_document WHERE id=? AND version=?",Integer.class,id,TestLegalDocuments.VERSION)>0)
   throw ServiceValues.error(HttpStatus.CONFLICT,"테스트 전용 문서는 변경·게시할 수 없어요. 정식 정책은 새 문서로 등록해 주세요.");
  if(r.effectiveAt()!=null&&!r.effectiveAt().isBlank())try{effective=OffsetDateTime.parse(r.effectiveAt()).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime();}catch(Exception e){throw ServiceValues.error(HttpStatus.BAD_REQUEST,"시행일은 시간대를 포함한 ISO 날짜로 입력해 주세요.");}
  if(r.published()){
   if(body.contains("{{")||title.contains("{{")||version.startsWith("draft-")||title.contains("검토 초안")||body.contains("미시행 초안"))
    throw ServiceValues.error(HttpStatus.CONFLICT,"문서의 미확정 항목을 채우고 게시용 버전·제목·본문을 확인해 주세요.");
   var settings=operator();if(!(settings.path("publicationApproved").asBoolean()||settings.path("legalReviewed").asBoolean())||settings.path("name").asText().isBlank()||settings.path("contactEmail").asText().isBlank()||settings.path("privacyOfficer").asText().isBlank()||settings.path("retentionDetails").asText().isBlank()||!settings.has("minimumAge")||effective==null)
    throw ServiceValues.error(HttpStatus.CONFLICT,"운영자·연락처·보유 기간·연령 정책·게시 승인·시행일을 먼저 확정해 주세요.");
   for(String field:List.of("processors","overseasTransfers","thirdParties"))if(settings.path(field).asText().isBlank())
    throw ServiceValues.error(HttpStatus.CONFLICT,"처리 위탁·국외 이전·제3자 제공의 실제 현황을 먼저 확정해 주세요. 해당되지 않으면 없음으로 작성해 주세요.");
   if(r.type().equals("optional_profile")&&settings.path("optionalProfilePurpose").asText().isBlank())throw ServiceValues.error(HttpStatus.CONFLICT,"선택 프로필 정보의 실제 이용 목적을 먼저 확정해 주세요.");
  }
  if(id==null){id=ServiceValues.id();jdbc.update("INSERT INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,r.type(),version,title,body,effective,r.published(),r.required(),r.reconfirm(),ServiceValues.now(),ServiceValues.now());}
  else {
   var old=jdbc.queryForList("SELECT published FROM legal_document WHERE id=? FOR UPDATE",id);if(old.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"문서를 찾을 수 없어요.");
   if(ServiceValues.bool(old.getFirst().get("published")))throw ServiceValues.error(HttpStatus.CONFLICT,"게시한 약관은 수정할 수 없어요. 새 버전을 등록해 주세요.");
   jdbc.update("UPDATE legal_document SET document_type=?,version=?,title=?,body=?,effective_at=?,published=?,consent_required=?,reconfirm=?,updated_at=? WHERE id=?",r.type(),version,title,body,effective,r.published(),r.required(),r.reconfirm(),ServiceValues.now(),id);
  }access.audit(admin,"legal.save",id);return id;
 }
 public tools.jackson.databind.JsonNode operator(){var values=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class);return values.isEmpty()?mapper.createObjectNode():mapper.readTree(values.getFirst());}
 public tools.jackson.databind.JsonNode configuration(String admin,String key){
  if(!Set.of("operator","moderation").contains(key))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"설정 종류를 확인해 주세요.");
  var values=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key=?",String.class,key);
  access.audit(admin,"config.read",key);
  return values.isEmpty()?mapper.valueToTree(key.equals("moderation")?Map.of("blockedWords",List.of()):Map.of()):mapper.readTree(values.getFirst());
 }
 @Transactional public void configuration(String admin,String key,Map<String,Object> values){
  if(!Set.of("operator","moderation").contains(key)||values==null)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"설정 종류를 확인해 주세요.");
  if(key.equals("operator")){
   Set<String> allowed=Set.of("name","operatorType","contactEmail","privacyOfficer","retentionDetails","processors","overseasTransfers","thirdParties","optionalProfilePurpose","minimumAge","legalReviewed","publicationApproved");
   if(!allowed.containsAll(values.keySet()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"지원하지 않는 운영 설정이에요.");
   if(values.containsKey("contactEmail")&&!String.valueOf(values.get("contactEmail")).matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"공개 연락처 이메일을 확인해 주세요.");
   if(values.containsKey("minimumAge")&&!Integer.valueOf(14).equals(values.get("minimumAge")))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"현재 가입 정책은 만 14세 이상(14)이에요.");
   for(String field:List.of("name","operatorType","contactEmail","privacyOfficer","retentionDetails","processors","overseasTransfers","thirdParties","optionalProfilePurpose"))
    if(values.containsKey(field)&&!(values.get(field) instanceof String))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"운영 정보는 항목별 텍스트로 입력해 주세요.");
   if(values.containsKey("publicationApproved")&&!(values.get("publicationApproved") instanceof Boolean))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"게시 승인 여부를 확인해 주세요.");
   if(values.containsKey("legalReviewed")&&!(values.get("legalReviewed") instanceof Boolean))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"검토 여부를 확인해 주세요.");
   if(Boolean.TRUE.equals(values.get("legalReviewed"))||Boolean.TRUE.equals(values.get("publicationApproved")))for(String field:List.of("name","contactEmail","privacyOfficer","retentionDetails","processors","overseasTransfers","thirdParties"))
    if(!(values.get(field) instanceof String text)||text.isBlank()||text.contains("{{")||text.equals("미정"))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"검토 완료로 저장하려면 운영 정보와 보유·파기·외부 제공 현황을 모두 확정해 주세요.");
  }else {Object terms=values.get("blockedWords");if(!(terms instanceof List<?> list)||list.size()>200||list.stream().anyMatch(v->!(v instanceof String s)||s.isBlank()||s.length()>50))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"차단 단어는 50자 이내 200개까지 등록할 수 있어요.");}
  String payload=mapper.writeValueAsString(values);if(payload.length()>20000)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"설정 내용이 너무 길어요.");
  jdbc.update("INSERT INTO service_configuration(config_key,payload,updated_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),updated_at=VALUES(updated_at)",key,payload,ServiceValues.now());access.audit(admin,"config.save",key);
 }

 @Transactional public void version(String admin,String platform,VersionPolicyRequest r){
  if(!Set.of("ios","android").contains(platform)||r==null||!validVersion(r.latest())||!validVersion(r.minimum())||compare(r.minimum(),r.latest())>0)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"플랫폼과 버전(예: 1.0.0)을 확인해 주세요.");
  String url=r.storeUrl()==null||r.storeUrl().isBlank()?null:r.storeUrl().trim();
  if(url!=null&&!url.matches(platform.equals("ios")?"https://apps\\.apple\\.com/[A-Za-z0-9/_?=&.%-]+":"https://play\\.google\\.com/store/apps/details\\?id=[A-Za-z0-9._]+"))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"실제 해당 스토어의 앱 URL을 입력해 주세요.");
  if(!r.minimum().equals("0.0.0")&&url==null)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"최소 지원 버전을 적용하려면 실제 업데이트 URL이 필요해요.");
  jdbc.update("INSERT INTO app_version_policy(platform,latest_version,minimum_version,store_url,message,updated_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE latest_version=VALUES(latest_version),minimum_version=VALUES(minimum_version),store_url=VALUES(store_url),message=VALUES(message),updated_at=VALUES(updated_at)",platform,r.latest(),r.minimum(),url,r.message()==null?"":r.message().substring(0,Math.min(500,r.message().length())),ServiceValues.now());access.audit(admin,"version.save",platform);
 }
 public static boolean validVersion(String v){return v!=null&&v.matches("[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}");}
 static int compare(String a,String b){var aa=a.split("\\.");var bb=b.split("\\.");for(int i=0;i<3;i++){int c=Integer.compare(Integer.parseInt(aa[i]),Integer.parseInt(bb[i]));if(c!=0)return c;}return 0;}
 public Map<String,Object> version(String platform,String current){
  if(!Set.of("ios","android").contains(platform)||!validVersion(current))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"앱 버전을 확인해 주세요.");
  var rows=jdbc.queryForList("SELECT * FROM app_version_policy WHERE platform=?",platform);if(rows.isEmpty())return Map.of("configured",false,"required",false,"available",false);
  var result=new LinkedHashMap<>(rows.getFirst());result.put("configured",true);result.put("required",compare(current,(String)result.get("minimum_version"))<0);result.put("available",compare(current,(String)result.get("latest_version"))<0);return result;
 }
}
