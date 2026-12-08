package kr.jeongchongmu.notification.service;

import java.util.UUID;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class LedgerGoalNotifications {
    private final JdbcTemplate jdbc;
    private final NotificationPush push;
    public LedgerGoalNotifications(JdbcTemplate jdbc,NotificationPush push) { this.jdbc=jdbc;this.push=push; }
    public void send(String user,String month,String kind,String title,String body) {
        var id=UUID.randomUUID().toString();var now=ServiceValues.now();
        jdbc.update("INSERT INTO account_notification(id,user_id,kind,title,body,event_id,created_at) VALUES (?,?,?,?,?,?,?)",id,user,kind,title,body,"ledger:"+month,now);
        push.enqueue(id,user,now);
    }
    public void cancelPending(String user,String kind) {
        jdbc.update("DELETE FROM notification_push WHERE notification_id IN (SELECT id FROM account_notification WHERE user_id=? AND kind=?)",user,kind);
    }
    public void cancelMonth(String user,String month,String kind) {
        jdbc.update("DELETE FROM notification_push WHERE notification_id IN (SELECT id FROM account_notification WHERE user_id=? AND kind=? AND event_id=?)",user,kind,"ledger:"+month);
    }
}
