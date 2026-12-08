package kr.jeongchongmu.friend.repository;

import java.time.LocalDateTime;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class MemberFriendRepository {
    private final JdbcTemplate jdbc;
    public MemberFriendRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public boolean lockUser(String user) {
        return !jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL FOR UPDATE",String.class,user).isEmpty();
    }
    public List<String> lockPair(String low,String high) {
        return jdbc.queryForList("SELECT id FROM `user` WHERE id IN (?,?) AND deleted_at IS NULL ORDER BY id FOR UPDATE",String.class,low,high);
    }
    public String userByEmail(String email) {
        var rows=jdbc.queryForList("SELECT a.user_id FROM local_account a JOIN `user` u ON u.id=a.user_id WHERE a.email=? AND u.deleted_at IS NULL",String.class,email);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public boolean emailVerified(String user) {
        // Verification is monotonic; avoid adding a reverse lock order with auth's account locks.
        return !jdbc.queryForList("SELECT user_id FROM local_account WHERE user_id=? AND email_verified_at IS NOT NULL",String.class,user).isEmpty();
    }
    public List<Map<String,String>> list(String user) {
        return jdbc.query("""
            SELECT f.id,f.status,f.requested_by,u.id AS friend_id,u.nickname
            FROM member_friendship f
            JOIN `user` u ON u.id=CASE WHEN f.user_low=? THEN f.user_high ELSE f.user_low END
            WHERE (f.user_low=? OR f.user_high=?) AND u.deleted_at IS NULL
              AND NOT EXISTS (SELECT 1 FROM user_block b WHERE
                (b.user_id=f.user_low AND b.target_user_id=f.user_high) OR
                (b.user_id=f.user_high AND b.target_user_id=f.user_low))
            ORDER BY u.nickname,u.id
            """,(rs,n)->Map.of("id",rs.getString("id"),"status",rs.getString("status"),
                "requestedBy",rs.getString("requested_by"),"userId",rs.getString("friend_id"),"name",rs.getString("nickname")),user,user,user);
    }
    public boolean blocked(String low,String high) {
        // Locking reads see blocks committed while this transaction waited for the pair,
        // even under MySQL REPEATABLE READ's earlier email/request snapshot.
        return !jdbc.queryForList("SELECT user_id FROM user_block WHERE user_id=? AND target_user_id=? FOR UPDATE",String.class,low,high).isEmpty()
            || !jdbc.queryForList("SELECT user_id FROM user_block WHERE user_id=? AND target_user_id=? FOR UPDATE",String.class,high,low).isEmpty();
    }
    public Map<String,Object> pair(String low,String high) {
        var rows=jdbc.queryForList("SELECT * FROM member_friendship WHERE user_low=? AND user_high=? FOR UPDATE",low,high);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public Map<String,Object> find(String id,String user) {
        var rows=jdbc.queryForList("SELECT * FROM member_friendship WHERE id=? AND (user_low=? OR user_high=?)",id,user,user);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public boolean coolingDown(String low,String high,LocalDateTime now) {
        return !jdbc.queryForList("SELECT user_low FROM friend_request_cooldown WHERE user_low=? AND user_high=? AND available_at>? FOR UPDATE",String.class,low,high,now).isEmpty();
    }
    public void cooldown(String low,String high,LocalDateTime until) {
        jdbc.update("INSERT INTO friend_request_cooldown(user_low,user_high,available_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE available_at=VALUES(available_at)",low,high,until);
    }
    public void create(String id,String low,String high,String from) {
        jdbc.update("INSERT INTO member_friendship(id,user_low,user_high,requested_by,status) VALUES (?,?,?,?,'pending')",id,low,high,from);
    }
    public void accept(String id) { jdbc.update("UPDATE member_friendship SET status='accepted' WHERE id=?",id); }
    public void remove(String id) { jdbc.update("DELETE FROM member_friendship WHERE id=?",id); }
    public void pruneAttempts(String user,LocalDateTime before) { jdbc.update("DELETE FROM friend_request_attempt WHERE user_id=? AND attempted_at<=?",user,before); }
    public int attempts(String user,LocalDateTime since) { return jdbc.queryForObject("SELECT COUNT(*) FROM friend_request_attempt WHERE user_id=? AND attempted_at>?",Integer.class,user,since); }
    public void attempt(String id,String user,LocalDateTime now) { jdbc.update("INSERT INTO friend_request_attempt(id,user_id,attempted_at) VALUES (?,?,?)",id,user,now); }
}
