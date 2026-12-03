package kr.jeongchongmu.support.service;

import java.util.*;
import java.util.Base64;
import kr.jeongchongmu.admin.service.ReleaseAdminService;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.global.util.SafeImage;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.support.dto.SupportTicketRequest;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupportService {
 private final JdbcTemplate jdbc;private final ServiceAccess access;
 static final Set<String> KINDS=Set.of("service","account","group","settlement","bug","improvement","other");
 public SupportService(JdbcTemplate jdbc,ServiceAccess access){this.jdbc=jdbc;this.access=access;}
 public List<Map<String,Object>> articles(String type,String category,String search){
  if(!Set.of("notice","faq").contains(type))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"목록 종류를 확인해 주세요.");
  String sql="SELECT id,article_type,title,body,category,sort_order,pinned,created_at,updated_at FROM support_article WHERE published=TRUE AND article_type=?";var args=new ArrayList<Object>();args.add(type);
  if(category!=null&&!category.isBlank()){sql+=" AND category=?";args.add(category);}
  if(search!=null&&!search.isBlank()){if(search.length()>100)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"검색어는 100자 이내로 입력해 주세요.");sql+=" AND (LOWER(title) LIKE ? OR LOWER(body) LIKE ?)";String key="%"+search.toLowerCase(Locale.ROOT).replace("%","").replace("_","")+"%";args.add(key);args.add(key);}
  return jdbc.queryForList(sql+" ORDER BY pinned DESC,sort_order,created_at DESC LIMIT 200",args.toArray());
 }
 public Map<String,Object> article(String id){var rows=jdbc.queryForList("SELECT * FROM support_article WHERE id=? AND published=TRUE",id);if(rows.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"게시글을 찾을 수 없어요.");return rows.getFirst();}

 @Transactional public String createTicket(String user,SupportTicketRequest input){
  UserRepository.requireActive(jdbc,user);
  if(input==null||input.type()==null||!KINDS.contains(input.type()))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"문의 종류를 선택해 주세요.");String key=ServiceValues.text(input.requestId(),80,"요청 번호");
  // Serialize idempotent creates and enforce a per-user creation cap.
  jdbc.queryForObject("SELECT id FROM `user` WHERE id=? FOR UPDATE",String.class,user);
  var existing=jdbc.queryForList("SELECT id FROM support_ticket WHERE user_id=? AND idempotency_key=?",String.class,user,key);if(!existing.isEmpty())return existing.getFirst();
  if(jdbc.queryForObject("SELECT COUNT(*) FROM support_ticket WHERE user_id=? AND created_at>?",Integer.class,user,ServiceValues.now().minusHours(1))>=10)throw ServiceValues.error(HttpStatus.TOO_MANY_REQUESTS,"문의는 한 시간에 10건까지 접수할 수 있어요.");
  String title=ServiceValues.text(input.title(),160,"제목"),body=ServiceValues.text(input.body(),5000,"내용"),contact=input.contact()==null?null:input.contact().trim();
  if(contact!=null&&!contact.isBlank()&&(contact.length()>254||!contact.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"답변 이메일을 확인해 주세요.");
  if(input.images()!=null&&input.images().size()>3)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"이미지는 3장까지 첨부할 수 있어요.");
  String id=ServiceValues.id();jdbc.update("INSERT INTO support_ticket(id,user_id,ticket_type,title,body,contact,status,app_version,os_name,idempotency_key,created_at,updated_at) VALUES (?,?,?,?,?,?,'received',?,?,?,?,?)",id,user,input.type(),title,body,contact,ReleaseAdminService.validVersion(input.appVersion())?input.appVersion():null,input.osName()!=null&&Set.of("ios","android","web").contains(input.osName())?input.osName():null,key,ServiceValues.now(),ServiceValues.now());
  if(input.images()!=null)for(String image:input.images())jdbc.update("INSERT INTO support_attachment(id,ticket_id,image_data) VALUES (?,?,?)",ServiceValues.id(),id,SafeImage.decode(image,2048));return id;
 }
 public List<Map<String,Object>> tickets(String user){return jdbc.queryForList("SELECT id,ticket_type,title,status,created_at,updated_at FROM support_ticket WHERE user_id=? ORDER BY created_at DESC LIMIT 200",user);}
 public Map<String,Object> ticket(String user,String id,boolean admin){
  var rows=admin?jdbc.queryForList("SELECT * FROM support_ticket WHERE id=?",id):jdbc.queryForList("SELECT * FROM support_ticket WHERE id=? AND user_id=?",id,user);
  if(rows.isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"문의를 찾을 수 없어요.");var result=new LinkedHashMap<>(rows.getFirst());result.remove("idempotency_key");
  result.put("replies",jdbc.queryForList("SELECT body,created_at FROM support_reply WHERE ticket_id=? ORDER BY created_at",id));
  result.put("images",jdbc.query("SELECT image_data FROM support_attachment WHERE ticket_id=?",(rs,n)->"data:image/png;base64,"+Base64.getEncoder().encodeToString(rs.getBytes(1)),id));return result;
 }
 @Transactional public void reply(String admin,String id,String body,String status){
  if(status==null||!Set.of("received","processing","answered").contains(status))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"문의 상태를 확인해 주세요.");
  if(jdbc.queryForList("SELECT id FROM support_ticket WHERE id=? FOR UPDATE",String.class,id).isEmpty())throw ServiceValues.error(HttpStatus.NOT_FOUND,"문의를 찾을 수 없어요.");
  if(body!=null&&!body.isBlank())jdbc.update("INSERT INTO support_reply(id,ticket_id,admin_id,body,created_at) VALUES (?,?,?,?,?)",ServiceValues.id(),id,admin,ServiceValues.text(body,5000,"답변"),ServiceValues.now());
  if(status.equals("answered")&&jdbc.queryForObject("SELECT COUNT(*) FROM support_reply WHERE ticket_id=?",Integer.class,id)==0)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"답변을 입력해 주세요.");
  jdbc.update("UPDATE support_ticket SET status=?,updated_at=? WHERE id=?",status,ServiceValues.now(),id);access.audit(admin,"ticket.reply",id);
 }
}
