package kr.jeongchongmu.ledger.service;

import java.time.*;
import kr.jeongchongmu.ledger.repository.LedgerGoalRepository;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class LedgerGoalScheduler {
    private final LedgerGoalRepository goals;
    private final LedgerGoalService service;
    public LedgerGoalScheduler(LedgerGoalRepository goals,LedgerGoalService service){this.goals=goals;this.service=service;}
    @Scheduled(fixedDelayString="${jeongchongmu.ledger-goal-interval-ms:60000}")
    public void check() {
        var now=ZonedDateTime.now(ZoneId.of("Asia/Seoul"));String after="";
        while(!Thread.currentThread().isInterrupted()) {
            var users=goals.usersAfter(after);if(users.isEmpty())return;
            for(String user:users) {
                try{service.evaluate(user,now);}
                catch(RuntimeException error){LoggerFactory.getLogger(getClass()).warn("소비 목표 알림 확인을 완료하지 못했어요. 다음 주기에 다시 시도해요.");}
            }
            after=users.getLast();
        }
    }
}
