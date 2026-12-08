package kr.jeongchongmu.friend.service;

import java.util.*;
import java.util.regex.Pattern;
import kr.jeongchongmu.friend.repository.MemberFriendRepository;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MemberFriendService {
    private static final Pattern MEMBER_CODE=Pattern.compile("[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}");
    private final MemberFriendRepository friends;
    private final FriendRequestLimits limits;
    public MemberFriendService(MemberFriendRepository friends,FriendRequestLimits limits) { this.friends=friends;this.limits=limits; }
    public static boolean isMemberCode(String value) { return MEMBER_CODE.matcher(value).matches(); }
    record Pair(String low,String high) {
        static Pair of(String a,String b) { return a.compareTo(b)<0?new Pair(a,b):new Pair(b,a); }
    }
    @Transactional(readOnly=true)
    public Map<String,List<Map<String,String>>> list(String user) {
        var accepted=new ArrayList<Map<String,String>>();var incoming=new ArrayList<Map<String,String>>();var outgoing=new ArrayList<Map<String,String>>();
        for(var row:friends.list(user)) {
            var entry=Map.of("id",row.get("id"),"userId",row.get("userId"),"name",row.get("name"));
            if("accepted".equals(row.get("status")))accepted.add(entry);
            else if(user.equals(row.get("requestedBy")))outgoing.add(entry);else incoming.add(entry);
        }
        return Map.of("friends",accepted,"incoming",incoming,"outgoing",outgoing);
    }
    @Transactional
    public String request(String user,String inputEmail) {
        limits.consume(user);
        String email=inputEmail==null?"":inputEmail.trim().toLowerCase(Locale.ROOT);
        if(email.length()>254||!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw ServiceValues.error(HttpStatus.BAD_REQUEST,"올바른 가입 이메일을 입력해 주세요.");
        String target=friends.userByEmail(email);
        if(target==null||target.equals(user))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"상대방의 가입 이메일을 확인해 주세요.");
        Pair pair=Pair.of(user,target);lock(pair);
        if(!target.equals(friends.userByEmail(email)))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"상대방의 가입 이메일을 확인해 주세요.");
        requireInteraction(pair);
        requireVerifiedPair(user,target);
        var existing=friends.pair(pair.low(),pair.high());
        if(existing!=null)return "accepted".equals(existing.get("status"))?"friends":user.equals(existing.get("requested_by"))?"outgoing":"incoming";
        if(friends.coolingDown(pair.low(),pair.high(),ServiceValues.now()))
            throw ServiceValues.error(HttpStatus.TOO_MANY_REQUESTS,"이 친구와는 요청 거절·취소 또는 연결 해제 후 24시간이 지나야 다시 요청할 수 있어요.");
        friends.create(ServiceValues.id(),pair.low(),pair.high(),user);
        return "sent";
    }
    @Transactional
    public void respond(String user,String id,boolean accept) {
        var request=lockedRequest(user,id);Pair pair=pair(request);
        requireInteraction(pair);
        if(user.equals(request.get("requested_by")))throw unavailable();
        if("accepted".equals(request.get("status"))) { if(accept)return;throw unavailable(); }
        if(accept){requireVerifiedPair(user,user.equals(pair.low())?pair.high():pair.low());friends.accept(id);}
        else { friends.remove(id);friends.cooldown(pair.low(),pair.high(),ServiceValues.now().plusDays(1)); }
    }
    @Transactional
    public void remove(String user,String id) {
        var request=lockedRequest(user,id);Pair pair=pair(request);
        if(!"accepted".equals(request.get("status"))&&!user.equals(request.get("requested_by")))throw unavailable();
        friends.remove(id);friends.cooldown(pair.low(),pair.high(),ServiceValues.now().plusDays(1));
    }
    private Map<String,Object> lockedRequest(String user,String id) {
        var found=friends.find(id,user);if(found==null)throw unavailable();
        Pair pair=pair(found);lock(pair);
        var current=friends.pair(pair.low(),pair.high());
        if(current==null||!id.equals(current.get("id")))throw unavailable();
        return current;
    }
    private static Pair pair(Map<String,Object> row) { return new Pair((String)row.get("user_low"),(String)row.get("user_high")); }
    private void lock(Pair pair) { if(friends.lockPair(pair.low(),pair.high()).size()!=2)throw unavailable(); }
    private void requireInteraction(Pair pair) { if(friends.blocked(pair.low(),pair.high()))throw ServiceValues.error(HttpStatus.FORBIDDEN,"이 회원과 새 요청을 주고받을 수 없어요."); }
    private void requireVerifiedPair(String user,String target) {
        if(!friends.emailVerified(user))throw new FriendEmailVerificationRequired();
        if(!friends.emailVerified(target))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"상대방이 이메일 인증을 완료한 뒤 친구 요청을 주고받을 수 있어요.");
    }
    private static ResponseStatusException unavailable() { return ServiceValues.error(HttpStatus.NOT_FOUND,"친구 요청을 찾을 수 없어요."); }
}
