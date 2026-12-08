package kr.jeongchongmu.notification.service;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LedgerGoalPushTest {
    @Test void monthEndPushExpiresAtKoreanMidnightAndThresholdPushesBelongToTheirMonth() {
        var before=LocalDateTime.parse("2026-12-31T14:59:59");var after=LocalDateTime.parse("2026-12-31T15:00:00");
        assertFalse(NotificationPush.expiredLedgerGoal("ledger_goal_reminder","ledger:2027-01",before));
        assertTrue(NotificationPush.expiredLedgerGoal("ledger_goal_reminder","ledger:2027-01",after));
        assertFalse(NotificationPush.expiredLedgerGoal("ledger_goal_threshold","ledger:2026-12",before));
        assertTrue(NotificationPush.expiredLedgerGoal("ledger_goal_threshold","ledger:2026-12",after));
        assertTrue(NotificationPush.expiredLedgerGoal("ledger_goal_threshold",null,before));
        assertFalse(NotificationPush.expiredLedgerGoal("invitation",null,after));
    }
}
