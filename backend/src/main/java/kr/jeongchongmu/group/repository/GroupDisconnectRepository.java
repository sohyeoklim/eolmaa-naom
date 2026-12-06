package kr.jeongchongmu.group.repository;

import java.time.LocalDateTime;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class GroupDisconnectRepository {
    private final JdbcTemplate jdbc;
    public GroupDisconnectRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public Map<String,Object> group(String id,boolean lock) {
        var rows=jdbc.queryForList("SELECT * FROM shared_group WHERE id=?"+(lock?" FOR UPDATE":""),id);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public boolean lockOwner(String owner) {
        return !jdbc.queryForList("SELECT revision FROM account_data_head WHERE user_id=? FOR UPDATE",Long.class,owner).isEmpty();
    }
    public boolean lockActiveUser(String user) {
        return !jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL FOR UPDATE",String.class,user).isEmpty();
    }
    public Map<String,Object> member(String group,String user,boolean lock) {
        var rows=jdbc.queryForList("SELECT member_id,joined_at FROM shared_group_member WHERE group_id=? AND user_id=?"+(lock?" FOR UPDATE":""),group,user);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public List<Map<String,Object>> visible(String group,String user,boolean owner) {
        return jdbc.query("""
            SELECT r.id,r.member_id,r.status,r.requested_at,r.resolved_at,u.nickname
            FROM group_disconnect_request r
            JOIN shared_group_member m ON m.group_id=r.group_id AND m.user_id=r.user_id
                AND m.member_id=r.member_id AND m.joined_at=r.membership_joined_at
            JOIN `user` u ON u.id=r.user_id AND u.deleted_at IS NULL
            WHERE r.group_id=?
            """+(owner?" AND r.status='pending'":" AND r.user_id=?")+" ORDER BY r.requested_at DESC,r.id"+(owner?"":" LIMIT 1"),
            (rs,n)->{
                var value=new LinkedHashMap<String,Object>();
                value.put("id",rs.getString("id"));value.put("memberId",rs.getString("member_id"));value.put("status",rs.getString("status"));
                value.put("requestedAt",ServiceValues.time(rs.getTimestamp("requested_at")));value.put("resolvedAt",ServiceValues.time(rs.getTimestamp("resolved_at")));
                if(owner)value.put("requesterName",rs.getString("nickname"));
                return value;
            },owner?new Object[]{group}:new Object[]{group,user});
    }
    public Map<String,Object> pending(String group,String user,String member,Object joined) {
        var rows=jdbc.queryForList("SELECT * FROM group_disconnect_request WHERE group_id=? AND user_id=? AND member_id=? AND membership_joined_at=? AND status='pending' FOR UPDATE",group,user,member,joined);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public Map<String,Object> request(String group,String id) {
        var rows=jdbc.queryForList("SELECT * FROM group_disconnect_request WHERE group_id=? AND id=? FOR UPDATE",group,id);
        return rows.isEmpty()?null:rows.getFirst();
    }
    public void create(String id,String group,String user,String member,Object joined,LocalDateTime now) {
        jdbc.update("INSERT INTO group_disconnect_request(id,group_id,user_id,member_id,membership_joined_at,status,requested_at) VALUES (?,?,?,?,?,'pending',?)",id,group,user,member,joined,now);
    }
    public void resolve(String id,String status,String owner,LocalDateTime now) {
        jdbc.update("UPDATE group_disconnect_request SET status=?,resolved_by=?,resolved_at=? WHERE id=?",status,owner,now,id);
    }
}
