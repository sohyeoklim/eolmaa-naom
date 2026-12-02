package kr.jeongchongmu;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

@Service
public class SharedGroupService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    public SharedGroupService(JdbcTemplate jdbc,ObjectMapper mapper) { this.jdbc=jdbc;this.mapper=mapper; }
    static LocalDateTime now() { return LocalDateTime.now(ZoneOffset.UTC); }
    private static LocalDateTime time(Object value) { return value instanceof java.sql.Timestamp timestamp?timestamp.toLocalDateTime():(LocalDateTime)value; }
    private static void identifier(String value) { require(value!=null&&!value.isBlank()&&value.length()<=128,HttpStatus.BAD_REQUEST,"모임과 멤버를 선택해 주세요."); }
    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND,"모임 또는 초대를 찾을 수 없습니다."); }
    private static void require(boolean ok,HttpStatus status,String message) { if(!ok)throw new ResponseStatusException(status,message); }
    private JsonNode document(String owner) {
        return document(owner,false);
    }
    private JsonNode document(String owner,boolean lock) {
        var rows=jdbc.query("SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1"+(lock?" FOR UPDATE":""),(rs,n)->mapper.readTree(rs.getString(1)),owner);
        if(rows.isEmpty())throw missing();return rows.getFirst();
    }
    static JsonNode event(JsonNode data,String id) {
        JsonNode found=null;
        for(JsonNode value:data.path("events")) if(id.equals(value.path("id").asText())) {
            require(found==null,HttpStatus.BAD_REQUEST,"중복된 모임 ID입니다.");found=value;
        }
        if(found==null)throw missing();return found;
    }
    private static JsonNode person(JsonNode event,String id) {
        JsonNode found=null;
        for(JsonNode value:event.path("people"))if(id.equals(value.path("id").asText())) {
            require(found==null,HttpStatus.BAD_REQUEST,"중복된 멤버 ID입니다.");found=value;
        }
        require(found!=null,HttpStatus.CONFLICT,"공유 모임에 연결된 멤버를 삭제할 수 없습니다.");
        return found;
    }
    // All writes lock the owner head first, then the group: invite/accept/data-save use the same order.
    private void lockOwner(String owner) {
        var rows=jdbc.queryForList("SELECT revision FROM account_data_head WHERE user_id=? FOR UPDATE",Long.class,owner);
        if(rows.isEmpty())throw missing();
    }
    private Map<String,Object> group(String id) {
        var rows=jdbc.queryForList("SELECT * FROM shared_group WHERE id=?",id);
        if(rows.isEmpty())throw missing();return rows.getFirst();
    }
    private Map<String,Object> lockGroup(String id) {
        var initial=group(id);lockOwner((String)initial.get("owner_user_id"));
        return jdbc.queryForMap("SELECT * FROM shared_group WHERE id=? FOR UPDATE",id);
    }
    private Map<String,Object> owned(String userId,String groupId) {
        var initial=group(groupId);
        require(userId.equals(initial.get("owner_user_id")),HttpStatus.FORBIDDEN,"총무만 관리할 수 있습니다.");
        return lockGroup(groupId);
    }
    private JsonNode source(Map<String,Object> group) {
        return event(document((String)group.get("owner_user_id")),(String)group.get("event_id"));
    }
    private String ownerName(Map<String,Object> group) {
        return jdbc.queryForObject("SELECT nickname FROM `user` WHERE id=?",String.class,group.get("owner_user_id"));
    }
    private List<Map<String,Object>> memberships(String groupId) {
        return jdbc.query("SELECT user_id,member_id,joined_at FROM shared_group_member WHERE group_id=?",(rs,n)->Map.<String,Object>of("userId",rs.getString(1),"memberId",rs.getString(2),"joinedAt",rs.getTimestamp(3).toLocalDateTime().toString()),groupId);
    }
    private List<Map<String,Object>> invitations(String groupId) {
        return jdbc.query("SELECT i.id,i.member_id,u.nickname,i.status,i.expires_at FROM group_invitation i JOIN `user` u ON u.id=i.target_user_id WHERE i.group_id=? ORDER BY i.created_at DESC",(rs,n)->Map.<String,Object>of("id",rs.getString(1),"memberId",rs.getString(2),"recipientName",rs.getString(3),"status",rs.getString(4).equals("pending")&&rs.getTimestamp(5).toLocalDateTime().isBefore(now())?"expired":rs.getString(4),"expiresAt",rs.getTimestamp(5).toLocalDateTime().atOffset(ZoneOffset.UTC).toString()),groupId);
    }
    private Map<String,Object> ownerInfo(Map<String,Object> group) {
        String id=(String)group.get("id");
        return Map.of("id",id,"eventId",group.get("event_id"),"role","owner","memberId",group.get("owner_member_id"),"members",memberships(id),"invitations",invitations(id));
    }
    private ObjectNode memberView(Map<String,Object> group,String memberId) {
        ObjectNode result=((ObjectNode)source(group)).deepCopy();
        // Only this group's records are returned, never the owner's whole account document.
        result.remove(List.of("sharing","readOnly","sourceEventId"));
        result.put("id","shared:"+group.get("id"));result.put("readOnly",true);
        result.set("sharing",mapper.valueToTree(Map.of("id",group.get("id"),"role","member","memberId",memberId,"ownerName",ownerName(group))));
        return result;
    }
    @Transactional(readOnly=true)
    public Map<String,Object> list(String userId) {
        var own=jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=?",userId);
        var joined=jdbc.queryForList("SELECT g.*,m.member_id AS my_member_id FROM shared_group g JOIN shared_group_member m ON m.group_id=g.id WHERE m.user_id=?",userId);
        var inbox=jdbc.queryForList("SELECT i.*,g.owner_user_id,g.event_id FROM group_invitation i JOIN shared_group g ON g.id=i.group_id WHERE i.target_user_id=? AND i.status='pending' AND i.expires_at>?",userId,now());
        var pending=new ArrayList<Map<String,Object>>();
        for(var invitation:inbox) {
            var value=event(document((String)invitation.get("owner_user_id")),(String)invitation.get("event_id"));
            pending.add(Map.of("id",invitation.get("id"),"groupName",value.path("name").asText(),"memberName",person(value,(String)invitation.get("member_id")).path("name").asText(),"ownerName",ownerName(invitation),"expiresAt",time(invitation.get("expires_at")).atOffset(ZoneOffset.UTC).toString()));
        }
        return Map.of("owned",own.stream().map(this::ownerInfo).toList(),"joined",joined.stream().map(g->memberView(g,(String)g.get("my_member_id"))).toList(),"invitations",pending);
    }
    @Transactional(readOnly=true)
    public JsonNode detail(String userId,String id) {
        var group=group(id);
        if(userId.equals(group.get("owner_user_id")))return source(group);
        var rows=jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=?",String.class,id,userId);
        if(rows.isEmpty())throw missing();return memberView(group,rows.getFirst());
    }
    @Transactional
    public Map<String,Object> invite(String userId,String eventId,String ownerMemberId,String memberId,String target) {
        identifier(eventId);identifier(memberId);
        String recipient=target==null?"":target.trim();
        require(!recipient.isEmpty()&&recipient.length()<=36,HttpStatus.BAD_REQUEST,"초대받을 회원 코드를 입력해 주세요.");
        require(!recipient.equals(userId),HttpStatus.BAD_REQUEST,"총무 본인은 초대할 수 없습니다.");
        require(jdbc.queryForObject("SELECT COUNT(*) FROM `user` WHERE id=?",Integer.class,recipient)==1,HttpStatus.BAD_REQUEST,"회원 코드를 확인해 주세요.");
        lockOwner(userId);
        var value=event(document(userId,true),eventId);
        require(eventId.length()<=128&&!eventId.startsWith("shared:"),HttpStatus.BAD_REQUEST,"모임 ID를 확인해 주세요.");
        person(value,memberId);
        var rows=jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=? AND event_id=? FOR UPDATE",userId,eventId);
        Map<String,Object> group;
        if(rows.isEmpty()) {
            identifier(ownerMemberId);
            person(value,ownerMemberId);
            require(!ownerMemberId.equals(memberId),HttpStatus.BAD_REQUEST,"총무와 초대할 멤버를 구분해 주세요.");
            String id=UUID.randomUUID().toString();
            jdbc.update("INSERT INTO shared_group(id,owner_user_id,event_id,owner_member_id,created_at) VALUES (?,?,?,?,?)",id,userId,eventId,ownerMemberId,now());
            group=group(id);
        } else group=rows.getFirst();
        String id=(String)group.get("id");
        require(!memberId.equals(group.get("owner_member_id")),HttpStatus.BAD_REQUEST,"총무 자리는 초대할 수 없습니다.");
        require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND member_id=? FOR UPDATE",id,memberId).isEmpty(),HttpStatus.CONFLICT,"이미 회원과 연결된 멤버입니다.");
        require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND user_id=? FOR UPDATE",id,recipient).isEmpty(),HttpStatus.CONFLICT,"이미 참여한 회원입니다.");
        // An invite targets an exact account, never an unverified email or a client-supplied owner.
        jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE group_id=? AND status='pending' AND (member_id=? OR target_user_id=?)",now(),id,memberId,recipient);
        String invitationId=UUID.randomUUID().toString();
        jdbc.update("INSERT INTO group_invitation(id,group_id,member_id,target_user_id,status,created_at,expires_at) VALUES (?,?,?,?,'pending',?,?)",invitationId,id,memberId,recipient,now(),now().plusDays(7));
        return Map.of("id",invitationId,"groupId",id);
    }
    @Transactional
    public Map<String,Object> respond(String userId,String invitationId,boolean accept) {
        var initial=jdbc.queryForList("SELECT * FROM group_invitation WHERE id=? AND target_user_id=?",invitationId,userId);
        if(initial.isEmpty())throw missing();
        var group=lockGroup((String)initial.getFirst().get("group_id"));
        var invitation=jdbc.queryForMap("SELECT * FROM group_invitation WHERE id=? FOR UPDATE",invitationId);
        String status=(String)invitation.get("status"),memberId=(String)invitation.get("member_id"),id=(String)group.get("id");
        if(accept&&status.equals("accepted")) {
            require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND user_id=? AND member_id=? FOR UPDATE",id,userId,memberId).size()==1,HttpStatus.CONFLICT,"참여 상태가 변경되었습니다.");
            return Map.of("groupId",id);
        }
        require(status.equals("pending")&&time(invitation.get("expires_at")).isAfter(now()),HttpStatus.CONFLICT,"만료되었거나 취소된 초대입니다.");
        if(accept) {
            require(!userId.equals(group.get("owner_user_id")),HttpStatus.BAD_REQUEST,"총무는 이미 모임을 관리하고 있습니다.");
            person(event(document((String)group.get("owner_user_id"),true),(String)group.get("event_id")),memberId);
            require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND (user_id=? OR member_id=?) FOR UPDATE",id,userId,memberId).isEmpty(),HttpStatus.CONFLICT,"이미 연결된 회원 또는 멤버입니다.");
            jdbc.update("INSERT INTO shared_group_member(group_id,user_id,member_id,joined_at) VALUES (?,?,?,?)",id,userId,memberId,now());
        }
        jdbc.update("UPDATE group_invitation SET status=?,responded_at=? WHERE id=?",accept?"accepted":"declined",now(),invitationId);
        return Map.of("groupId",id);
    }
    @Transactional
    public void revoke(String userId,String groupId,String invitationId) {
        owned(userId,groupId);
        int count=jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE id=? AND group_id=? AND status='pending'",now(),invitationId,groupId);
        require(count==1,HttpStatus.CONFLICT,"이미 처리되었거나 존재하지 않는 초대입니다.");
    }
    @Transactional
    public void removeMember(String userId,String groupId,String memberUserId) {
        owned(userId,groupId);
        int count=jdbc.update("DELETE FROM shared_group_member WHERE group_id=? AND user_id=?",groupId,memberUserId);
        require(count==1,HttpStatus.NOT_FOUND,"연결된 회원을 찾을 수 없습니다.");
        // Guest allocations stay unchanged; an old accepted invitation cannot grant access again.
        jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE group_id=? AND target_user_id=? AND status IN ('pending','accepted')",now(),groupId,memberUserId);
    }
    public void validateOwnedData(String userId,JsonNode data) {
        for(var group:jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=? FOR UPDATE",userId)) {
            JsonNode value;
            try { value=event(data,(String)group.get("event_id")); }
            catch(ResponseStatusException e) { throw new ResponseStatusException(HttpStatus.CONFLICT,"공유 중인 모임을 삭제할 수 없습니다."); }
            person(value,(String)group.get("owner_member_id"));
            for(var member:jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? FOR UPDATE",group.get("id")))person(value,(String)member.get("member_id"));
            for(var invitation:jdbc.queryForList("SELECT member_id FROM group_invitation WHERE group_id=? AND status='pending' AND expires_at>? FOR UPDATE",group.get("id"),now()))person(value,(String)invitation.get("member_id"));
        }
    }
}
