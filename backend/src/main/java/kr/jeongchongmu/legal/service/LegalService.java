package kr.jeongchongmu.legal.service;

import java.time.*;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.legal.dto.ConsentDecision;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class LegalService {
 private final JdbcTemplate jdbc;private final ObjectMapper mapper;private final TestLegalDocuments testDocuments;
 public LegalService(JdbcTemplate jdbc,ObjectMapper mapper){this(jdbc,mapper,new TestLegalDocuments(jdbc,false));}
 @Autowired
 public LegalService(JdbcTemplate jdbc,ObjectMapper mapper,TestLegalDocuments testDocuments){this.jdbc=jdbc;this.mapper=mapper;this.testDocuments=testDocuments;}

 public List<Map<String,Object>> current(){
  var all=jdbc.queryForList("SELECT * FROM legal_document WHERE published=TRUE AND effective_at<=? ORDER BY effective_at DESC,created_at DESC,version DESC,id DESC",ServiceValues.now());
  var chosen=new LinkedHashMap<String,Map<String,Object>>();for(var row:all)chosen.putIfAbsent((String)row.get("document_type"),view(row));
  if(chosen.isEmpty()&&!formalRegistrationOnly())for(var row:testDocuments.current())chosen.putIfAbsent((String)row.get("document_type"),view(row));
  return new ArrayList<>(chosen.values());
 }
 private boolean formalRegistrationOnly(){
  var rows=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='registration_policy_mode'",String.class);
  return !rows.isEmpty()&&mapper.readTree(rows.getFirst()).path("formalOnly").asBoolean();
 }
 public List<Map<String,Object>> registrationDocuments(){
  var current=current();if(!formalRegistrationOnly())return current;
  var documents=new LinkedHashMap<String,Map<String,Object>>();for(var document:current)documents.put((String)document.get("type"),document);
  for(String type:List.of("terms","privacy"))if(!documents.containsKey(type)){
   var candidates=jdbc.queryForList("SELECT * FROM legal_document WHERE document_type=? AND version<>? ORDER BY created_at DESC,version DESC,id DESC LIMIT 1",type,TestLegalDocuments.VERSION);
   if(!candidates.isEmpty())documents.put(type,view(candidates.getFirst()));
  }
  return new ArrayList<>(documents.values());
 }
 Map<String,Object> view(Map<String,Object> row){var result=new LinkedHashMap<String,Object>();for(String f:List.of("id","version","title","body"))result.put(f,row.get(f));result.put("type",row.get("document_type"));result.put("required",Set.of("terms","privacy").contains(row.get("document_type"))||ServiceValues.bool(row.get("consent_required")));result.put("reconfirm",ServiceValues.bool(row.get("reconfirm")));result.put("published",ServiceValues.bool(row.get("published")));result.put("testDocument",TestLegalDocuments.isTestDocument(row));result.put("effectiveAt",ServiceValues.time(row.get("effective_at")));return result;}
 public Map<String,Object> document(String type,String version){
  if(version==null)return current().stream().filter(d->type.equals(d.get("type"))).findFirst().orElseGet(()->{
   var drafts=jdbc.queryForList("SELECT * FROM legal_document WHERE document_type=? AND version<>? ORDER BY created_at DESC,version DESC,id DESC LIMIT 1",type,TestLegalDocuments.VERSION);
   if(drafts.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"문서를 찾을 수 없어요.");return view(drafts.getFirst());});
  var rows=jdbc.queryForList("SELECT * FROM legal_document WHERE document_type=? AND version=? AND (published=TRUE OR (? AND version=?))",type,version,testDocuments.enabled()&&!formalRegistrationOnly(),TestLegalDocuments.VERSION);
  if(rows.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"문서를 찾을 수 없어요.");return view(rows.getFirst());
 }
 public JsonNode operator(){var rows=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='operator'",String.class);return rows.isEmpty()?mapper.createObjectNode():mapper.readTree(rows.getFirst());}
 public List<Map<String,Object>> validateRegistration(List<ConsentDecision> decisions,boolean optionalData,Boolean ageConfirmed){
  var docs=current();if(docs.stream().noneMatch(d->"terms".equals(d.get("type")))||docs.stream().noneMatch(d->"privacy".equals(d.get("type"))))throw ServiceValues.error(HttpStatus.SERVICE_UNAVAILABLE,"가입 약관을 준비 중이에요. 기존 계정은 로그인할 수 있어요.");
  var accepted=new HashSet<String>();if(decisions!=null)for(var d:decisions)if(d.accepted())accepted.add(d.documentId());
  for(var doc:docs)if((Set.of("terms","privacy").contains(doc.get("type"))||Boolean.TRUE.equals(doc.get("required"))||optionalData&&"optional_profile".equals(doc.get("type")))&&!accepted.contains(doc.get("id")))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"필수 약관 및 선택 정보 동의 내용을 확인해 주세요.");
  if(optionalData&&docs.stream().noneMatch(d->"optional_profile".equals(d.get("type"))))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"선택 정보 수집 동의를 준비 중이에요. 생년월일과 성별을 비우고 가입해 주세요.");
  if(!Boolean.TRUE.equals(ageConfirmed))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"만 14세 이상만 가입할 수 있어요. 연령 확인을 체크해 주세요.");return docs;
 }
 public void validateBirthDateAge(String value){if(value==null||value.isBlank())return;try{if(LocalDate.parse(value).plusYears(14).isAfter(LocalDate.now(ZoneId.of("Asia/Seoul"))))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"만 14세 미만은 가입하거나 해당 생년월일을 저장할 수 없어요.");}catch(java.time.format.DateTimeParseException e){throw ServiceValues.error(HttpStatus.BAD_REQUEST,"생년월일을 확인해 주세요.");}}
 @Transactional public void accept(String user,List<ConsentDecision> decisions){
  UserRepository.requireActive(jdbc,user);
  var docs=current();var valid=new HashSet<String>();docs.forEach(d->valid.add((String)d.get("id")));
  if(decisions==null)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"동의 내용을 확인해 주세요.");
  jdbc.queryForObject("SELECT id FROM `user` WHERE id=? FOR UPDATE",String.class,user);
  for(var d:decisions){if(!valid.contains(d.documentId()))throw ServiceValues.error(HttpStatus.CONFLICT,"약관이 변경됐어요. 다시 확인해 주세요.");
   var previous=jdbc.queryForList("SELECT withdrawn_at FROM user_consent WHERE user_id=? AND document_id=?",user,d.documentId());boolean wasAccepted=!previous.isEmpty()&&previous.getFirst().get("withdrawn_at")==null;
   if(wasAccepted!=d.accepted())jdbc.update("INSERT INTO user_consent_event(id,user_id,document_id,accepted,occurred_at) VALUES (?,?,?,?,?)",ServiceValues.id(),user,d.documentId(),d.accepted(),ServiceValues.now());
   if(d.accepted()&&!wasAccepted)jdbc.update("INSERT INTO user_consent(user_id,document_id,accepted_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE accepted_at=VALUES(accepted_at),withdrawn_at=NULL",user,d.documentId(),ServiceValues.now());
   else if(!d.accepted()) {jdbc.update("UPDATE user_consent SET withdrawn_at=? WHERE user_id=? AND document_id=? AND withdrawn_at IS NULL",ServiceValues.now(),user,d.documentId());if(docs.stream().anyMatch(doc->doc.get("id").equals(d.documentId())&&"optional_profile".equals(doc.get("type"))))jdbc.update("UPDATE `user` SET birth_date=NULL,birth_year=NULL,gender=NULL WHERE id=?",user);}}
 }
 public void recordAge(String user){jdbc.update("INSERT INTO registration_age_confirmation(user_id,minimum_age,confirmed_at) VALUES (?,14,?)",user,ServiceValues.now());}
 public void validatePublicName(String name){if(name==null)return;var rows=jdbc.queryForList("SELECT payload FROM service_configuration WHERE config_key='moderation'",String.class);if(rows.isEmpty())return;for(var word:mapper.readTree(rows.getFirst()).path("blockedWords"))if(!word.asText().isBlank()&&name.toLowerCase(Locale.ROOT).contains(word.asText().toLowerCase(Locale.ROOT)))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"성명에 부적절한 표현이 포함되어 있어요.");}
 public void validateOptionalProfile(String user,String birth,String gender){if((birth==null||birth.isBlank())&&(gender==null||gender.isBlank()))return;var optional=current().stream().filter(d->"optional_profile".equals(d.get("type"))).findFirst();if(optional.isEmpty()||jdbc.queryForObject("SELECT COUNT(*) FROM user_consent WHERE user_id=? AND document_id=? AND withdrawn_at IS NULL",Integer.class,user,optional.get().get("id"))==0)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"생년월일·성별을 새로 저장하려면 약관 동의 관리에서 선택 정보 수집에 동의해 주세요.");}
 public static void requirePostingConsent(JdbcTemplate jdbc,String user){
  var documents=jdbc.queryForList("SELECT id,reconfirm FROM legal_document WHERE document_type='terms' AND published=TRUE AND effective_at<=? ORDER BY effective_at DESC,created_at DESC,version DESC,id DESC LIMIT 1",ServiceValues.now());if(documents.isEmpty())return;
  var current=documents.getFirst();boolean reconfirm=ServiceValues.bool(current.get("reconfirm"));
  String sql="SELECT COUNT(*) FROM user_consent c JOIN legal_document d ON d.id=c.document_id WHERE c.user_id=? AND d.document_type='terms' AND d.published=TRUE AND c.withdrawn_at IS NULL"+(reconfirm?" AND d.id=?":"");
  int count=reconfirm?jdbc.queryForObject(sql,Integer.class,user,current.get("id")):jdbc.queryForObject(sql,Integer.class,user);
  if(count==0)throw ServiceValues.error(HttpStatus.FORBIDDEN,"마이페이지의 약관 동의 관리에서 이용약관에 동의한 뒤 기록을 저장해 주세요.");
 }
 public Map<String,Object> consentStatus(String user){var history=jdbc.queryForList("SELECT c.document_id,c.accepted_at,c.withdrawn_at,d.document_type,d.version FROM user_consent c JOIN legal_document d ON d.id=c.document_id WHERE c.user_id=?",user);var accepted=new HashSet<String>();for(var row:history)if(row.get("withdrawn_at")==null)accepted.add((String)row.get("document_id"));return Map.of("documents",current(),"acceptedDocumentIds",accepted,"history",history);}
}

