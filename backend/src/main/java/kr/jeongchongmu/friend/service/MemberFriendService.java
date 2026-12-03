package kr.jeongchongmu.friend.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import kr.jeongchongmu.moderation.service.ModerationService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MemberFriendService {
    private static final Pattern MEMBER_CODE = Pattern.compile("[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}");
    private final JdbcTemplate jdbc;

    public MemberFriendService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public static boolean isMemberCode(String value) {
        return MEMBER_CODE.matcher(value).matches();
    }

    record Pair(String low, String high) {
        static Pair of(String first, String second) {
            return first.compareTo(second) < 0 ? new Pair(first, second) : new Pair(second, first);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, List<Map<String, String>>> list(String userId) {
        var rows = jdbc.query("""
            SELECT f.id, f.status, f.requested_by, u.id AS friend_id, u.nickname
            FROM member_friendship f
            JOIN `user` u ON u.id = CASE WHEN f.user_low = ? THEN f.user_high ELSE f.user_low END
            WHERE (f.user_low = ? OR f.user_high = ?) AND u.deleted_at IS NULL
            ORDER BY u.nickname, u.id
            """, (rs, index) -> Map.of("id", rs.getString("id"), "status", rs.getString("status"),
            "requestedBy", rs.getString("requested_by"), "userId", rs.getString("friend_id"),
            "name", rs.getString("nickname")), userId, userId, userId);

        var friends = new ArrayList<Map<String, String>>();
        var incoming = new ArrayList<Map<String, String>>();
        var outgoing = new ArrayList<Map<String, String>>();
        for (var row : rows) {
            var entry = Map.of("id", row.get("id"), "userId", row.get("userId"), "name", row.get("name"));
            if (row.get("status").equals("accepted")) friends.add(entry);
            else if (row.get("requestedBy").equals(userId)) outgoing.add(entry);
            else incoming.add(entry);
        }
        return Map.of("friends", friends, "incoming", incoming, "outgoing", outgoing);
    }

    @Transactional
    public void request(String userId, String memberCode) {
        String target = memberCode == null ? "" : memberCode.strip().toLowerCase(Locale.ROOT);
        if (!isMemberCode(target) || target.equals(userId) ||
                jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL", String.class, target).isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "상대방의 회원 코드를 확인해 주세요.");
        Pair pair = Pair.of(userId, target);
        ModerationService.requireInteraction(jdbc,userId,target);
        // A reverse request must still be accepted from the inbox.
        jdbc.update("""
            INSERT INTO member_friendship(id,user_low,user_high,requested_by,status) VALUES (?,?,?,?,'pending')
            ON DUPLICATE KEY UPDATE id=id
            """, UUID.randomUUID().toString(), pair.low(), pair.high(), userId);
    }

    @Transactional
    public void respond(String userId, String requestId, boolean accept) {
        String condition = " WHERE id=? AND (user_low=? OR user_high=?) AND requested_by<>? AND status='pending'";
        int count = jdbc.update((accept ? "UPDATE member_friendship SET status='accepted'" : "DELETE FROM member_friendship")
            + condition, requestId, userId, userId, userId);
        if (count == 0) {
            if (accept && !jdbc.queryForList("SELECT id FROM member_friendship WHERE id=? AND (user_low=? OR user_high=?) AND requested_by<>? AND status='accepted'",
                    String.class, requestId, userId, userId, userId).isEmpty()) return;
            throw unavailable();
        }
    }

    @Transactional
    public void remove(String userId, String requestId) {
        int count = jdbc.update("""
            DELETE FROM member_friendship
            WHERE id=? AND (user_low=? OR user_high=?) AND (status='accepted' OR requested_by=?)
            """, requestId, userId, userId, userId);
        if (count == 0) throw unavailable();
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "친구 요청을 찾을 수 없어요.");
    }
}
