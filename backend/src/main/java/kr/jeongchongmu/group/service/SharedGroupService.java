package kr.jeongchongmu.group.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;
import kr.jeongchongmu.friend.service.MemberFriendService;
import kr.jeongchongmu.group.dto.GroupChangeSnapshot;
import kr.jeongchongmu.group.repository.SharedGroupReadRepository;
import kr.jeongchongmu.moderation.service.ModerationService;
import kr.jeongchongmu.notification.service.GroupNotifications;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import kr.jeongchongmu.user.repository.UserRepository;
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
    private static final String FRIEND_MEMBER_PREFIX = "member:";
    private static final SecureRandom LINK_RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final GroupNotifications notifications;
    private final SharedGroupReadRepository reads;
    public SharedGroupService(JdbcTemplate jdbc, ObjectMapper mapper,
            GroupNotifications notifications, SharedGroupReadRepository reads) {
        this.jdbc=jdbc;this.mapper=mapper;this.notifications=notifications;
        this.reads=reads;
    }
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
    public static JsonNode event(JsonNode data,String id) {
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
        UserRepository.requireActive(jdbc,owner);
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
    private JsonNode listedSource(Map<String, Object> group, Map<String, JsonNode> documents) {
        var data = documents.get((String) group.get("owner_user_id"));
        if (data == null) throw missing();
        return event(data, (String) group.get("event_id"));
    }

    private ObjectNode memberView(Map<String,Object> group,String memberId,String viewerId) {
        return memberView(group, memberId, source(group),
            memberships((String) group.get("id")),
            reads.acceptedFriends(viewerId), ownerName(group));
    }

    private ObjectNode memberView(
            Map<String, Object> group, String memberId, JsonNode original,
            List<Map<String, Object>> connected, List<Map<String, Object>> friends,
            String ownerNickname) {
        ObjectNode result = ((ObjectNode) original).deepCopy();
        String version = GroupVersions.of((String) group.get("owner_user_id"), result, mapper);
        result.remove(List.of("sharing", "readOnly", "sourceEventId"));
        result.put("id", "shared:" + group.get("id"));
        result.put("readOnly", true);
        var connectedMemberIds = connected.stream()
            .map(member -> (String) member.get("memberId")).sorted().toList();
        var memberByUser = new HashMap<String, String>();
        memberByUser.put((String) group.get("owner_user_id"), (String) group.get("owner_member_id"));
        for (var member : connected) {
            memberByUser.put((String) member.get("userId"), (String) member.get("memberId"));
        }
        // Use only this viewer's accepted friends and this group's member bindings.
        var friendMemberIds = new LinkedHashMap<String, String>();
        for (var friend : friends) {
            String friendMemberId = memberByUser.get(friend.get("friend_user_id"));
            if (friendMemberId != null) {
                friendMemberIds.put(FRIEND_MEMBER_PREFIX + friend.get("id"), friendMemberId);
            }
        }
        result.set("sharing", mapper.valueToTree(Map.of(
            "id", group.get("id"), "role", "member", "memberId", memberId,
            "ownerName", ownerNickname, "ownerMemberId", group.get("owner_member_id"),
            "connectedMemberIds", connectedMemberIds,
            "friendMemberIds", friendMemberIds, "version", version)));
        return result;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> list(String userId) {
        var at = now();
        var own = reads.ownedGroups(userId);
        var joined = reads.joinedGroups(userId);
        var inbox = reads.receivedInvitations(userId, at);

        var ownIds = new LinkedHashSet<String>();
        var groupIds = new LinkedHashSet<String>();
        var ownerIds = new LinkedHashSet<String>();
        for (var group : own) {
            ownIds.add((String) group.get("id"));
            groupIds.add((String) group.get("id"));
        }
        for (var group : joined) {
            groupIds.add((String) group.get("id"));
            ownerIds.add((String) group.get("owner_user_id"));
        }
        for (var invitation : inbox) {
            ownerIds.add((String) invitation.get("owner_user_id"));
        }

        var documents = reads.latestDocuments(ownerIds);
        var membersByGroup = reads.memberships(groupIds);
        var invitationsByGroup = reads.invitations(ownIds, at);
        List<Map<String, Object>> friends = joined.isEmpty()
            ? List.of() : reads.acceptedFriends(userId);

        var pending = new ArrayList<Map<String, Object>>();
        for (var invitation : inbox) {
            var value = listedSource(invitation, documents);
            pending.add(Map.of(
                "id", invitation.get("id"), "groupName", value.path("name").asText(),
                "memberName", person(value, (String) invitation.get("member_id")).path("name").asText(),
                "ownerName", invitation.get("owner_nickname"),
                "expiresAt", time(invitation.get("expires_at")).atOffset(ZoneOffset.UTC).toString()));
        }

        var ownedViews = new ArrayList<Map<String, Object>>();
        for (var group : own) {
            String id = (String) group.get("id");
            ownedViews.add(Map.of(
                "id", id, "eventId", group.get("event_id"), "role", "owner",
                "memberId", group.get("owner_member_id"),
                "members", membersByGroup.getOrDefault(id, List.of()),
                "invitations", invitationsByGroup.getOrDefault(id, List.of())));
        }

        var joinedViews = new ArrayList<ObjectNode>();
        for (var group : joined) {
            String id = (String) group.get("id");
            joinedViews.add(memberView(group, (String) group.get("my_member_id"),
                listedSource(group, documents),
                membersByGroup.getOrDefault(id, List.of()), friends,
                (String) group.get("owner_nickname")));
        }
        return Map.of("owned", ownedViews, "joined", joinedViews, "invitations", pending);
    }

    @Transactional(readOnly=true)
    public JsonNode detail(String userId,String id) {
        var group=group(id);
        if(userId.equals(group.get("owner_user_id")))return source(group);
        var rows=jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=?",String.class,id,userId);
        if(rows.isEmpty())throw missing();return memberView(group,rows.getFirst(),userId);
    }

    @Transactional(readOnly=true, propagation=org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public GroupChangeSnapshot changeSnapshot(String userId,String id) {
        identifier(id);
        var value=group(id);
        String owner=(String)value.get("owner_user_id");
        if(!userId.equals(owner)&&jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=?",String.class,id,userId).isEmpty())throw missing();
        return new GroupChangeSnapshot(id,owner,GroupVersions.of(owner,source(value),mapper));
    }

    // The account-data transaction already holds the owner's revision lock.
    public void inviteNewEventFriends(String userId, JsonNode data, long previousRevision) {
        var candidates = new ArrayList<JsonNode>();
        for (var value : data.path("events")) {
            if (value.path("closed").asBoolean()) continue;
            for (var member : value.path("people")) {
                if (member.path("id").asText().startsWith(FRIEND_MEMBER_PREFIX)) {
                    candidates.add(value);
                    break;
                }
            }
        }
        if (candidates.isEmpty()) return;

        var existingIds = new HashSet<String>();
        if (previousRevision > 0) {
            for (var value : document(userId, true).path("events")) existingIds.add(value.path("id").asText());
        }
        var newEvents = new LinkedHashMap<String, Set<String>>();
        var friendshipIds = new TreeSet<String>();
        String ownerMemberId = "self:" + userId;
        for (var value : candidates) {
            String eventId = value.path("id").asText();
            if (existingIds.contains(eventId)) continue;
            identifier(eventId);
            require(!eventId.startsWith("shared:"), HttpStatus.BAD_REQUEST, "모임 ID를 확인해 주세요.");
            person(event(data, eventId), ownerMemberId);

            var selected = new LinkedHashSet<String>();
            for (var member : value.path("people")) {
                String memberId = member.path("id").asText();
                if (!memberId.startsWith(FRIEND_MEMBER_PREFIX)) continue;
                String friendshipId = memberId.substring(FRIEND_MEMBER_PREFIX.length());
                if (MemberFriendService.isMemberCode(friendshipId)) {
                    person(value, memberId);
                    selected.add(friendshipId);
                }
            }
            newEvents.put(eventId, selected);
            friendshipIds.addAll(selected);
        }

        var recipients = new HashMap<String, String>();
        for (String friendshipId : friendshipIds) {
            var accepted = jdbc.queryForList("""
                SELECT CASE WHEN user_low=? THEN user_high ELSE user_low END FROM member_friendship
                WHERE id=? AND (user_low=? OR user_high=?) AND status='accepted' FOR UPDATE
                """, String.class, userId, friendshipId, userId, userId);
            if (accepted.isEmpty()) continue;
            String recipient = accepted.getFirst();
            if (!jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL", String.class, recipient).isEmpty())
                recipients.put(friendshipId, recipient);
        }
        for (var entry : newEvents.entrySet()) {
            var targets = entry.getValue().stream().filter(recipients::containsKey).toList();
            if (targets.isEmpty()) continue;
            String groupId = createGroup(userId, entry.getKey(), ownerMemberId);
            var value = event(data, entry.getKey());
            for (String target : targets) createInvitation(groupId, FRIEND_MEMBER_PREFIX + target, recipients.get(target), value);
        }
    }

    private String createGroup(String userId, String eventId, String ownerMemberId) {
        String groupId = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO shared_group(id,owner_user_id,event_id,owner_member_id,created_at) VALUES (?,?,?,?,?)",
            groupId, userId, eventId, ownerMemberId, now());
        return groupId;
    }

    private String createInvitation(String groupId, String memberId, String target, JsonNode event) {
        String invitationId = UUID.randomUUID().toString();
        var createdAt = now();
        jdbc.update("INSERT INTO group_invitation(id,group_id,member_id,target_user_id,status,created_at,expires_at) VALUES (?,?,?,?,'pending',?,?)",
            invitationId, groupId, memberId, target, createdAt, createdAt.plusDays(7));
        notifications.invite(target, event);
        return invitationId;
    }

    private static boolean finalized(JsonNode value) { return value.path("settlementFinalized").asBoolean(); }

    @Transactional
    public Map<String, Object> issueJoinLink(String userId, String eventId, String ownerMemberId, List<String> memberIds) {
        identifier(eventId);
        require(!eventId.startsWith("shared:"), HttpStatus.BAD_REQUEST, "내가 관리하는 모임을 선택해 주세요.");
        require(memberIds != null && !memberIds.isEmpty(), HttpStatus.BAD_REQUEST, "합류할 멤버를 선택해 주세요.");
        lockOwner(userId);
        var value = event(document(userId, true), eventId);
        require(value.path("closed").asBoolean(), HttpStatus.CONFLICT, "종료한 모임에서 링크를 만들 수 있어요.");
        var rows = jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=? AND event_id=? FOR UPDATE", userId, eventId);
        String groupId;
        if (rows.isEmpty()) {
            String accountSeat = "self:" + userId;
            for (var member : value.path("people")) {
                if (accountSeat.equals(member.path("id").asText())) ownerMemberId = accountSeat;
            }
            identifier(ownerMemberId);
            person(value, ownerMemberId);
            groupId = createGroup(userId, eventId, ownerMemberId);
        } else {
            var group = rows.getFirst();
            groupId = (String) group.get("id");
            ownerMemberId = (String) group.get("owner_member_id");
        }
        var blocked = unavailableLinkSlots(groupId, ownerMemberId, true);
        var selected = new LinkedHashSet<>(memberIds);
        for (String memberId : selected) {
            identifier(memberId);
            person(value, memberId);
            require(isGuestSlot(memberId, blocked), HttpStatus.CONFLICT, "합류할 수 있는 멤버를 다시 선택해 주세요.");
        }

        byte[] random = new byte[32];
        LINK_RANDOM.nextBytes(random);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        var expires = now().plusDays(7);
        jdbc.update("DELETE FROM group_join_link WHERE group_id=?", groupId);
        jdbc.update("INSERT INTO group_join_link(group_id,token_hash,expires_at) VALUES (?,?,?)", groupId, joinLinkHash(token), expires);
        for (String memberId : selected)
            jdbc.update("INSERT INTO group_join_link_slot(group_id,member_id) VALUES (?,?)", groupId, memberId);
        return Map.of("token", token, "expiresAt", expires.atOffset(ZoneOffset.UTC).toString());
    }

    @Transactional
    public void revokeJoinLink(String userId, String eventId) {
        identifier(eventId);
        lockOwner(userId);
        var ids = jdbc.queryForList("SELECT id FROM shared_group WHERE owner_user_id=? AND event_id=? FOR UPDATE", String.class, userId, eventId);
        if (!ids.isEmpty()) jdbc.update("DELETE FROM group_join_link WHERE group_id=?", ids.getFirst());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> previewJoinLink(String userId, String token) {
        String groupId = joinLinkGroup(joinLinkHash(token));
        var group = group(groupId);
        if (userId.equals(group.get("owner_user_id"))) return Map.of("eventId", group.get("event_id"));
        if (hasMembership(groupId, userId)) return Map.of("eventId", "shared:" + groupId);
        if (hasPendingInvitation(groupId, userId, false)) return Map.of("pendingInvite", true);

        var value = source(group);
        require(value.path("closed").asBoolean(), HttpStatus.NOT_FOUND, "종료한 모임을 찾을 수 없어요.");
        var blocked = unavailableLinkSlots(groupId, (String) group.get("owner_member_id"), false);
        var allowed = new HashSet<>(jdbc.queryForList("SELECT member_id FROM group_join_link_slot WHERE group_id=?", String.class, groupId));
        var seats = new ArrayList<Map<String, String>>();
        for (var member : value.path("people")) {
            String id = member.path("id").asText();
            if (allowed.contains(id) && isGuestSlot(id, blocked))
                seats.add(Map.of("id", id, "name", member.path("name").asText()));
        }
        return Map.of("name", value.path("name").asText(), "members", seats);
    }

    @Transactional
    public Map<String, Object> claimJoinLink(String userId, String token, String memberId) {
        identifier(memberId);
        String hash = joinLinkHash(token), groupId = joinLinkGroup(hash);
        var group = lockGroup(groupId);
        UserRepository.requireActive(jdbc,userId);
        ModerationService.requireInteraction(jdbc,userId,(String)group.get("owner_user_id"));
        // The owner can rotate or revoke a link while another account opens it.
        require(!jdbc.queryForList("SELECT group_id FROM group_join_link WHERE token_hash=? AND expires_at>? FOR UPDATE",
            String.class, hash, now()).isEmpty(), HttpStatus.NOT_FOUND, "만료되었거나 취소된 링크예요.");
        require(!userId.equals(group.get("owner_user_id")), HttpStatus.CONFLICT, "총무는 이미 이 모임에 참여했어요.");
        var membership = jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=? FOR UPDATE",
            String.class, groupId, userId);
        if (!membership.isEmpty()) {
            require(membership.getFirst().equals(memberId), HttpStatus.CONFLICT, "이미 모임에 연결된 계정이에요.");
            return Map.of("eventId", "shared:" + groupId);
        }
        require(!hasPendingInvitation(groupId, userId, true), HttpStatus.CONFLICT, "받은 모임 초대에서 수락해 주세요.");
        var value = event(document((String) group.get("owner_user_id"), true), (String) group.get("event_id"));
        require(value.path("closed").asBoolean(), HttpStatus.NOT_FOUND, "종료한 모임을 찾을 수 없어요.");
        person(value, memberId);
        require(isGuestSlot(memberId, unavailableLinkSlots(groupId, (String) group.get("owner_member_id"), true)),
            HttpStatus.CONFLICT, "이미 연결되었거나 초대 중인 멤버예요.");
        int consumed = jdbc.update("DELETE FROM group_join_link_slot WHERE group_id=? AND member_id=?", groupId, memberId);
        require(consumed == 1, HttpStatus.CONFLICT, "이 링크에서 선택할 수 있는 멤버가 아니에요.");
        jdbc.update("INSERT INTO shared_group_member(group_id,user_id,member_id,joined_at) VALUES (?,?,?,?)",
            groupId, userId, memberId, now());
        notifications.joined(groupId, (String) group.get("owner_user_id"), userId, memberId, value);
        return Map.of("eventId", "shared:" + groupId);
    }

    private String joinLinkGroup(String hash) {
        var ids = jdbc.queryForList("SELECT group_id FROM group_join_link WHERE token_hash=? AND expires_at>?", String.class, hash, now());
        if (ids.isEmpty()) throw missing();
        return ids.getFirst();
    }

    private boolean hasMembership(String groupId, String userId) {
        return !jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=?", String.class, groupId, userId).isEmpty();
    }

    private boolean hasPendingInvitation(String groupId, String userId, boolean lock) {
        return !jdbc.queryForList("SELECT id FROM group_invitation WHERE group_id=? AND target_user_id=? AND status='pending' AND expires_at>?"
            + (lock ? " FOR UPDATE" : ""), String.class, groupId, userId, now()).isEmpty();
    }

    private Set<String> unavailableLinkSlots(String groupId, String ownerMemberId, boolean lock) {
        String locking = lock ? " FOR UPDATE" : "";
        var blocked = new HashSet<String>();
        blocked.add(ownerMemberId);
        blocked.addAll(jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=?" + locking, String.class, groupId));
        blocked.addAll(jdbc.queryForList("SELECT member_id FROM group_invitation WHERE group_id=? AND status='pending' AND expires_at>?" + locking,
            String.class, groupId, now()));
        return blocked;
    }

    private static boolean isGuestSlot(String memberId, Set<String> blocked) {
        return !blocked.contains(memberId) && !memberId.startsWith("self:") && !memberId.startsWith(FRIEND_MEMBER_PREFIX);
    }

    private static String joinLinkHash(String token) {
        require(token != null && token.matches("[A-Za-z0-9_-]{43}"), HttpStatus.NOT_FOUND, "합류 링크를 찾을 수 없어요.");
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    @Transactional
    public Map<String,Object> invite(String userId,String eventId,String ownerMemberId,String memberId,String target) {
        identifier(eventId);identifier(memberId);
        String recipient=target==null?"":target.trim();
        require(!recipient.isEmpty()&&recipient.length()<=36,HttpStatus.BAD_REQUEST,"초대받을 회원 코드를 입력해 주세요.");
        require(!recipient.equals(userId),HttpStatus.BAD_REQUEST,"총무 본인은 초대할 수 없습니다.");
        ModerationService.requireInteraction(jdbc,userId,recipient);
        require(jdbc.queryForObject("SELECT COUNT(*) FROM `user` WHERE id=? AND deleted_at IS NULL",Integer.class,recipient)==1,HttpStatus.BAD_REQUEST,"회원 코드를 확인해 주세요.");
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
            group=group(createGroup(userId,eventId,ownerMemberId));
        } else group=rows.getFirst();
        String id=(String)group.get("id");
        require(!memberId.equals(group.get("owner_member_id")),HttpStatus.BAD_REQUEST,"총무 자리는 초대할 수 없습니다.");
        require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND member_id=? FOR UPDATE",id,memberId).isEmpty(),HttpStatus.CONFLICT,"이미 회원과 연결된 멤버입니다.");
        require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND user_id=? FOR UPDATE",id,recipient).isEmpty(),HttpStatus.CONFLICT,"이미 참여한 회원입니다.");
        // An invite targets an exact account, never an unverified email or a client-supplied owner.
        jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE group_id=? AND status='pending' AND (member_id=? OR target_user_id=?)",now(),id,memberId,recipient);
        String invitationId=createInvitation(id,memberId,recipient,value);
        return Map.of("id",invitationId,"groupId",id);
    }
    @Transactional
    public Map<String,Object> respond(String userId,String invitationId,boolean accept) {
        var initial=jdbc.queryForList("SELECT * FROM group_invitation WHERE id=? AND target_user_id=?",invitationId,userId);
        if(initial.isEmpty())throw missing();
        var group=lockGroup((String)initial.getFirst().get("group_id"));
        UserRepository.requireActive(jdbc,userId);
        var invitation=jdbc.queryForMap("SELECT * FROM group_invitation WHERE id=? FOR UPDATE",invitationId);
        String status=(String)invitation.get("status"),memberId=(String)invitation.get("member_id"),id=(String)group.get("id");
        if(accept&&status.equals("accepted")) {
            require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND user_id=? AND member_id=? FOR UPDATE",id,userId,memberId).size()==1,HttpStatus.CONFLICT,"참여 상태가 변경되었습니다.");
            return Map.of("groupId",id);
        }
        require(status.equals("pending")&&time(invitation.get("expires_at")).isAfter(now()),HttpStatus.CONFLICT,"만료되었거나 취소된 초대입니다.");
        if(accept) {
            ModerationService.requireInteraction(jdbc,userId,(String)group.get("owner_user_id"));
            var value = event(document((String)group.get("owner_user_id"),true),(String)group.get("event_id"));
            require(!userId.equals(group.get("owner_user_id")),HttpStatus.BAD_REQUEST,"총무는 이미 모임을 관리하고 있습니다.");
            person(value,memberId);
            require(jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=? AND (user_id=? OR member_id=?) FOR UPDATE",id,userId,memberId).isEmpty(),HttpStatus.CONFLICT,"이미 연결된 회원 또는 멤버입니다.");
            jdbc.update("INSERT INTO shared_group_member(group_id,user_id,member_id,joined_at) VALUES (?,?,?,?)",id,userId,memberId,now());
            notifications.joined(id, (String) group.get("owner_user_id"), userId, memberId, value);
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
        var slots = jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? AND user_id=? FOR UPDATE",
            String.class, groupId, memberUserId);
        if (!slots.isEmpty()) jdbc.update("DELETE FROM group_join_link_slot WHERE group_id=? AND member_id=?", groupId, slots.getFirst());
        int count=jdbc.update("DELETE FROM shared_group_member WHERE group_id=? AND user_id=?",groupId,memberUserId);
        require(count==1,HttpStatus.NOT_FOUND,"연결된 회원을 찾을 수 없습니다.");
        // Cancel the old binding's requests now, even if a rapid rejoin has the same stored timestamp.
        jdbc.update("UPDATE group_disconnect_request SET status='cancelled',resolved_by=?,resolved_at=? WHERE group_id=? AND user_id=? AND status='pending'",userId,now(),groupId,memberUserId);
        jdbc.update("DELETE FROM settlement_reminder WHERE user_id=? AND group_id=?", memberUserId, groupId);
        // Guest allocations stay unchanged; an old accepted invitation cannot grant access again.
        jdbc.update("UPDATE group_invitation SET status='revoked',responded_at=? WHERE group_id=? AND target_user_id=? AND status IN ('pending','accepted')",now(),groupId,memberUserId);
    }
    public void validateOwnedData(String userId,JsonNode data) {
        for(var group:jdbc.queryForList("SELECT * FROM shared_group WHERE owner_user_id=? FOR UPDATE",userId)) {
            JsonNode value;
            try { value=event(data,(String)group.get("event_id")); }
            catch(ResponseStatusException e) {
                if(!e.getStatusCode().equals(HttpStatus.NOT_FOUND))throw e;
                require(AccountEventValidation.emptyForDeletion(event(document(userId,true),(String)group.get("event_id"))),HttpStatus.CONFLICT,"지출·입금·정산 이력이 없는 모임만 삭제할 수 있어요.");
                String id=(String)group.get("id");
                jdbc.update("DELETE FROM settlement_reminder WHERE group_id=? OR (owner_user_id=? AND event_id=?)",id,userId,group.get("event_id"));
                jdbc.update("DELETE FROM account_notification WHERE event_id=? OR (user_id=? AND event_id=?)","shared:"+id,userId,group.get("event_id"));
                jdbc.update("DELETE FROM group_join_link_slot WHERE group_id=?",id);
                jdbc.update("DELETE FROM group_join_link WHERE group_id=?",id);
                jdbc.update("DELETE FROM group_invitation WHERE group_id=?",id);
                jdbc.update("DELETE FROM shared_group_member WHERE group_id=?",id);
                jdbc.update("DELETE FROM shared_group WHERE id=?",id);
                continue;
            }
            person(value,(String)group.get("owner_member_id"));
            for(var member:jdbc.queryForList("SELECT member_id FROM shared_group_member WHERE group_id=? FOR UPDATE",group.get("id")))person(value,(String)member.get("member_id"));
            for(var invitation:jdbc.queryForList("SELECT member_id FROM group_invitation WHERE group_id=? AND status='pending' AND expires_at>? FOR UPDATE",group.get("id"),now()))person(value,(String)invitation.get("member_id"));
        }
    }

    public void processAccountChanges(String owner, JsonNode data, long revision) {
        var previous = revision > 0 ? eventIndex(document(owner, true)) : Map.<String, JsonNode>of();
        var next = eventIndex(data);
        for (var entry : previous.entrySet()) {
            if(!next.containsKey(entry.getKey())) {
                require(AccountEventValidation.emptyForDeletion(entry.getValue()),HttpStatus.CONFLICT,"지출·입금·정산 이력이 없는 모임만 삭제할 수 있어요.");
                jdbc.update("DELETE FROM settlement_reminder WHERE owner_user_id=? AND event_id=?",owner,entry.getKey());
                jdbc.update("DELETE FROM account_notification WHERE user_id=? AND event_id=?",owner,entry.getKey());
                continue;
            }
            if (entry.getValue().path("closed").asBoolean()) require(next.containsKey(entry.getKey()), HttpStatus.CONFLICT,
                "종료한 모임은 삭제할 수 없어요.");
            if (finalized(entry.getValue())) require(entry.getValue().equals(next.get(entry.getKey())), HttpStatus.CONFLICT,
                "정산이 확정된 모임은 수정하거나 삭제할 수 없어요.");
        }
        for (var entry : next.entrySet()) {
            var event = entry.getValue();
            var before = previous.get(entry.getKey());
            AccountEventValidation.validate(before, event);
            validateTravelCurrency(before, event);
            require(!event.has("settlementFinalized") || event.path("settlementFinalized").isBoolean(), HttpStatus.BAD_REQUEST,
                "정산 확정 상태를 확인해 주세요.");
            if (finalized(event) && (before == null || !finalized(before))) {
                var unlocked = ((ObjectNode) event).deepCopy();
                unlocked.remove("settlementFinalized");
                require(before != null && before.path("closed").asBoolean() && before.equals(unlocked), HttpStatus.CONFLICT,
                    "종료한 모임의 최신 기록을 확인한 뒤 정산을 확정해 주세요.");
                try {
                    require(SettlementCalculation.transfers(before).isEmpty(), HttpStatus.CONFLICT, "남은 입금을 모두 확인해 주세요.");
                } catch (IllegalArgumentException error) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, error.getMessage());
                }
            }
            notifications.accountChanged(owner, before, event);
        }
    }

    private static void validateTravelCurrency(JsonNode before, JsonNode event) {
        boolean travel = event.path("type").asText().equals("여행");
        String currency = event.path("travelCurrency").asText("KRW");
        if (before != null && before.path("type").asText().equals("여행")) {
            require(travel && currency.equals(before.path("travelCurrency").asText("KRW")), HttpStatus.CONFLICT,
                "여행을 만든 뒤에는 결제 통화를 바꿀 수 없어요.");
        }
        if (!travel || event.equals(before)) return;
        require(currency.matches("[A-Z]{3}"), HttpStatus.BAD_REQUEST, "여행 결제 통화를 확인해 주세요.");
        TravelSettingsValidation.validate(before, event);

        // Keep the original currency of historical expenses created before travel currency was fixed.
        var originalCurrencies = new HashMap<String, String>();
        if (before != null) {
            for (var expense : before.path("expenses"))
                originalCurrencies.put(expense.path("id").asText(), expense.path("foreignPayment").path("currency").asText("KRW"));
        }
        for (var expense : event.path("expenses")) {
            String expected = originalCurrencies.getOrDefault(expense.path("id").asText(), currency);
            String payment = expense.path("foreignPayment").path("currency").asText("KRW");
            require(expected.equals(payment), HttpStatus.CONFLICT, "지출의 결제 통화를 확인해 주세요.");
        }
    }

    public void prepareOwnerReminders(String owner, JsonNode data) { notifications.prepareOwnerReminders(owner, data); }

    private static Map<String, JsonNode> eventIndex(JsonNode data) {
        var events = new LinkedHashMap<String, JsonNode>();
        for (var event : data.path("events")) {
            String id = event.path("id").asText();
            identifier(id);
            require(event.isObject() && events.putIfAbsent(id, event) == null, HttpStatus.BAD_REQUEST, "모임 정보가 중복되었습니다.");
        }
        return events;
    }
}
