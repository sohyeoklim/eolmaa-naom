package kr.jeongchongmu.group.repository;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Read queries for the authenticated user's shared-group list. */
@Repository
public class SharedGroupReadRepository {
    private static final int BATCH_SIZE = 500;

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final ObjectMapper mapper;

    public SharedGroupReadRepository(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
        this.mapper = mapper;
    }

    public List<Map<String, Object>> ownedGroups(String userId) {
        return jdbc.queryForList(
            "SELECT * FROM shared_group WHERE owner_user_id=?", userId);
    }

    public List<Map<String, Object>> joinedGroups(String userId) {
        return jdbc.queryForList("""
            SELECT g.*, m.member_id AS my_member_id, u.nickname AS owner_nickname
            FROM shared_group g
            JOIN shared_group_member m ON m.group_id=g.id
            JOIN `user` u ON u.id=g.owner_user_id
            WHERE m.user_id=?
            """, userId);
    }

    public List<Map<String, Object>> receivedInvitations(String userId, LocalDateTime at) {
        return jdbc.queryForList("""
            SELECT i.*, g.owner_user_id, g.event_id, u.nickname AS owner_nickname
            FROM group_invitation i
            JOIN shared_group g ON g.id=i.group_id
            JOIN `user` u ON u.id=g.owner_user_id
            WHERE i.target_user_id=? AND i.status='pending' AND i.expires_at>?
            """, userId, at);
    }

    public List<Map<String, Object>> acceptedFriends(String userId) {
        return jdbc.queryForList("""
            SELECT id,
                   CASE WHEN user_low=? THEN user_high ELSE user_low END AS friend_user_id
            FROM member_friendship
            WHERE (user_low=? OR user_high=?) AND status='accepted'
            ORDER BY id
            """, userId, userId, userId);
    }

    public Map<String, JsonNode> latestDocuments(Collection<String> ownerIds) {
        var result = new HashMap<String, JsonNode>();
        forBatches(ownerIds, batch -> {
            named.query("""
                SELECT d.user_id, d.payload
                FROM account_data d
                JOIN (
                    SELECT user_id, MAX(revision) AS revision
                    FROM account_data
                    WHERE user_id IN (:ids)
                    GROUP BY user_id
                ) latest ON latest.user_id=d.user_id AND latest.revision=d.revision
                """, Map.of("ids", batch), rs -> {
                    result.put(rs.getString("user_id"), mapper.readTree(rs.getString("payload")));
                });
        });
        return result;
    }

    public Map<String, List<Map<String, Object>>> memberships(Collection<String> groupIds) {
        var result = new HashMap<String, List<Map<String, Object>>>();
        forBatches(groupIds, batch -> {
            named.query("""
                SELECT group_id, user_id, member_id, joined_at
                FROM shared_group_member
                WHERE group_id IN (:ids)
                ORDER BY group_id, user_id
                """, Map.of("ids", batch), rs -> {
                    Map<String, Object> member = Map.of(
                        "userId", rs.getString("user_id"),
                        "memberId", rs.getString("member_id"),
                        "joinedAt", rs.getTimestamp("joined_at").toLocalDateTime().toString()
                    );
                    result.computeIfAbsent(rs.getString("group_id"), key -> new ArrayList<>())
                        .add(member);
                });
        });
        return result;
    }

    public Map<String, List<Map<String, Object>>> invitations(
            Collection<String> groupIds, LocalDateTime at) {
        var result = new HashMap<String, List<Map<String, Object>>>();
        forBatches(groupIds, batch -> {
            named.query("""
                SELECT i.group_id, i.id, i.member_id, u.nickname, i.status, i.expires_at
                FROM group_invitation i
                JOIN `user` u ON u.id=i.target_user_id
                WHERE i.group_id IN (:ids)
                ORDER BY i.group_id, i.created_at DESC
                """, Map.of("ids", batch), rs -> {
                    String status = rs.getString("status");
                    var expires = rs.getTimestamp("expires_at").toLocalDateTime();
                    if ("pending".equals(status) && expires.isBefore(at)) status = "expired";
                    Map<String, Object> invitation = Map.of(
                        "id", rs.getString("id"),
                        "memberId", rs.getString("member_id"),
                        "recipientName", rs.getString("nickname"),
                        "status", status,
                        "expiresAt", expires.atOffset(ZoneOffset.UTC).toString()
                    );
                    result.computeIfAbsent(rs.getString("group_id"), key -> new ArrayList<>())
                        .add(invitation);
                });
        });
        return result;
    }

    private void forBatches(Collection<String> ids, Consumer<List<String>> query) {
        var unique = new ArrayList<>(new LinkedHashSet<>(ids));
        for (int start = 0; start < unique.size(); start += BATCH_SIZE) {
            query.accept(unique.subList(start, Math.min(start + BATCH_SIZE, unique.size())));
        }
    }
}

