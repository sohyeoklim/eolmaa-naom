package kr.jeongchongmu.group.service;

import java.time.LocalDateTime;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.group.repository.GroupDisconnectRepository;
import kr.jeongchongmu.notification.service.GroupNotifications;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

@Service
public class GroupDisconnectService {
    private final GroupDisconnectRepository requests;
    private final SharedGroupService sharing;
    private final GroupNotifications notifications;
    public GroupDisconnectService(GroupDisconnectRepository requests,SharedGroupService sharing,GroupNotifications notifications) {
        this.requests=requests;this.sharing=sharing;this.notifications=notifications;
    }
    private static ResponseStatusException missing() { return ServiceValues.error(HttpStatus.NOT_FOUND,"현재 모임의 연결 또는 요청을 찾을 수 없어요."); }
    private Map<String,Object> group(String id,boolean lock) {
        var value=requests.group(id,false);if(value==null)throw missing();
        if(!lock)return value;
        String owner=(String)value.get("owner_user_id");
        if(!requests.lockOwner(owner))throw missing();
        if(!requests.lockActiveUser(owner))throw missing();
        var locked=requests.group(id,true);if(locked==null)throw missing();
        if(!owner.equals(locked.get("owner_user_id")))throw ServiceValues.error(HttpStatus.CONFLICT,"총무가 변경됐어요. 다시 확인해 주세요.");
        return locked;
    }
    @Transactional(readOnly=true)
    public Map<String,Object> list(String user,String groupId) {
        var group=group(groupId,false);boolean owner=user.equals(group.get("owner_user_id"));
        if(!owner&&requests.member(groupId,user,false)==null)throw missing();
        return Map.of("role",owner?"owner":"member","requests",requests.visible(groupId,user,owner));
    }
    @Transactional
    public Map<String,Object> request(String user,String groupId) {
        var group=group(groupId,true);
        if(!requests.lockActiveUser(user))throw ServiceValues.error(HttpStatus.UNAUTHORIZED,"다시 로그인해 주세요.");
        if(user.equals(group.get("owner_user_id")))throw ServiceValues.error(HttpStatus.CONFLICT,"총무는 연결 해제를 요청할 수 없어요.");
        var member=requests.member(groupId,user,true);if(member==null)throw missing();
        var existing=requests.pending(groupId,user,(String)member.get("member_id"),member.get("joined_at"));
        if(existing!=null)return Map.of("id",existing.get("id"),"status","pending");
        // The authenticated account chooses only its own current binding; no target user/member comes from the client.
        JsonNode event=sharing.detail((String)group.get("owner_user_id"),groupId);
        String id=ServiceValues.id();
        requests.create(id,groupId,user,(String)member.get("member_id"),member.get("joined_at"),ServiceValues.now());
        notifications.disconnectRequested((String)group.get("owner_user_id"),(String)member.get("member_id"),event);
        return Map.of("id",id,"status","pending");
    }
    @Transactional
    public Map<String,Object> decide(String owner,String groupId,String requestId,Boolean approve) {
        if(approve==null)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"승인 또는 거절을 선택해 주세요.");
        var group=group(groupId,true);
        if(!owner.equals(group.get("owner_user_id")))throw ServiceValues.error(HttpStatus.FORBIDDEN,"현재 총무만 요청을 처리할 수 있어요.");
        var request=requests.request(groupId,requestId);if(request==null)throw missing();
        if(!"pending".equals(request.get("status")))return Map.of("id",requestId,"status",request.get("status"));
        String user=(String)request.get("user_id");
        var current=requests.member(groupId,user,true);
        if(current==null||user.equals(owner)||!current.get("member_id").equals(request.get("member_id"))||
                !time(current.get("joined_at")).equals(time(request.get("membership_joined_at")))) {
            requests.resolve(requestId,"cancelled",owner,ServiceValues.now());
            return Map.of("id",requestId,"status","cancelled");
        }
        JsonNode event=sharing.detail(owner,groupId);
        if(approve)sharing.removeMember(owner,groupId,user);
        String status=approve?"approved":"rejected";
        requests.resolve(requestId,status,owner,ServiceValues.now());
        notifications.disconnectResolved(user,groupId,event,approve);
        return Map.of("id",requestId,"status",status);
    }
    private static LocalDateTime time(Object value) { return value instanceof java.sql.Timestamp timestamp?timestamp.toLocalDateTime():(LocalDateTime)value; }
}
