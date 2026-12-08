package kr.jeongchongmu.ledger.repository;

import java.util.List;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class LedgerGoalRepository {
    public record Goal(Long amount,long revision,int notifiedLevel) {}
    public record Settings(boolean thresholdEnabled,boolean reminderEnabled,long revision) {}
    private final JdbcTemplate jdbc;
    public LedgerGoalRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public void lockUser(String user) { UserRepository.requireActive(jdbc,user); }
    public Goal goal(String user,String month) {
        var rows=jdbc.query("SELECT amount,revision,notified_level FROM ledger_month_goal WHERE user_id=? AND goal_month=?",
            (rs,n)->new Goal(rs.getObject("amount",Long.class),rs.getLong("revision"),rs.getInt("notified_level")),user,month);
        return rows.isEmpty()?new Goal(null,0,0):rows.getFirst();
    }
    public Settings settings(String user) {
        var rows=jdbc.query("SELECT * FROM ledger_goal_setting WHERE user_id=?",(rs,n)->new Settings(rs.getBoolean("threshold_enabled"),rs.getBoolean("reminder_enabled"),rs.getLong("revision")),user);
        return rows.isEmpty()?new Settings(true,true,0):rows.getFirst();
    }
    public void save(String user,String month,Long amount,Goal previous,int level) {
        if(previous.revision()==0)jdbc.update("INSERT INTO ledger_month_goal(user_id,goal_month,amount,revision,notified_level) VALUES (?,?,?,1,?)",user,month,amount,level);
        else jdbc.update("UPDATE ledger_month_goal SET amount=?,revision=revision+1,notified_level=? WHERE user_id=? AND goal_month=?",amount,level,user,month);
    }
    public void saveSettings(String user,boolean threshold,boolean reminder,Settings previous) {
        if(previous.revision()==0)jdbc.update("INSERT INTO ledger_goal_setting(user_id,threshold_enabled,reminder_enabled,revision) VALUES (?,?,?,1)",user,threshold,reminder);
        else jdbc.update("UPDATE ledger_goal_setting SET threshold_enabled=?,reminder_enabled=?,revision=revision+1 WHERE user_id=?",threshold,reminder,user);
    }
    public void markLevel(String user,String month,int level) {
        jdbc.update("UPDATE ledger_month_goal SET notified_level=? WHERE user_id=? AND goal_month=? AND notified_level<?",level,user,month,level);
    }
    public boolean claimNotice(String user,String month,String kind) {
        // Caller serializes this check and insert with the active-user lock.
        if(!jdbc.queryForList("SELECT notice_kind FROM ledger_goal_notice WHERE user_id=? AND goal_month=? AND notice_kind=?",String.class,user,month,kind).isEmpty())return false;
        jdbc.update("INSERT INTO ledger_goal_notice(user_id,goal_month,notice_kind) VALUES (?,?,?)",user,month,kind);
        return true;
    }
    public List<String> usersAfter(String after) {
        return jdbc.queryForList("SELECT s.user_id FROM ledger_goal_setting s JOIN `user` u ON u.id=s.user_id WHERE u.deleted_at IS NULL AND s.user_id>? ORDER BY s.user_id LIMIT 100",String.class,after);
    }
}
