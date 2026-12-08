package kr.jeongchongmu.user.repository;

import java.time.LocalDateTime;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** The service owns the transaction; locked parents also serialize replies and resolutions. */
@Repository
public class DataRetentionRepository {
    private final JdbcTemplate jdbc;
    public DataRetentionRepository(JdbcTemplate jdbc){this.jdbc=jdbc;}
    public int deleteTickets(LocalDateTime cutoff,int limit){
        var ids=jdbc.queryForList("SELECT id FROM support_ticket WHERE created_at<=? ORDER BY created_at,id LIMIT ? FOR UPDATE",String.class,cutoff,limit);
        for(String id:ids){
            jdbc.update("DELETE FROM support_attachment WHERE ticket_id=?",id);
            jdbc.update("DELETE FROM support_reply WHERE ticket_id=?",id);
            jdbc.update("DELETE FROM support_ticket WHERE id=?",id);
        }
        return ids.size();
    }
    public int deleteReports(LocalDateTime cutoff,int limit){
        var ids=jdbc.queryForList("SELECT id FROM moderation_report WHERE status='resolved' AND resolved_at<=? ORDER BY resolved_at,id LIMIT ? FOR UPDATE",String.class,cutoff,limit);
        for(String id:ids)jdbc.update("DELETE FROM moderation_report WHERE id=?",id);
        return ids.size();
    }
    public int deleteArchives(LocalDateTime cutoff,int limit){
        var ids=jdbc.queryForList("SELECT a.id FROM account_settlement_archive a JOIN account_deletion_request r ON r.id=a.deletion_request_id WHERE r.status='completed' AND r.completed_at<=? AND a.archived_at<=? ORDER BY a.archived_at,a.id LIMIT ? FOR UPDATE",String.class,cutoff,cutoff,limit);
        for(String id:ids)jdbc.update("DELETE FROM account_settlement_archive WHERE id=?",id);
        return ids.size();
    }
    public int deleteAudit(LocalDateTime cutoff,int limit){
        var ids=jdbc.queryForList("SELECT id FROM admin_audit WHERE created_at<=? ORDER BY created_at,id LIMIT ? FOR UPDATE",String.class,cutoff,limit);
        for(String id:ids)jdbc.update("DELETE FROM admin_audit WHERE id=?",id);
        return ids.size();
    }
    public void record(LocalDateTime now,int tickets,int reports,int archives,int audit){
        jdbc.update("DELETE FROM retention_run WHERE completed_at<=?",now.minusYears(1));
        jdbc.update("INSERT INTO retention_run(id,completed_at,tickets_deleted,reports_deleted,archives_deleted,audit_deleted) VALUES (?,?,?,?,?,?)",ServiceValues.id(),now,tickets,reports,archives,audit);
    }
}
