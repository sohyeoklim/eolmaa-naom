package kr.jeongchongmu.ledger.service;

import java.math.BigInteger;
import java.time.*;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.ledger.dto.LedgerGoalRequest;
import kr.jeongchongmu.ledger.repository.LedgerGoalRepository;
import kr.jeongchongmu.notification.service.LedgerGoalNotifications;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LedgerGoalService {
    private final LedgerGoalRepository goals;
    private final LedgerConsumptionService consumption;
    private final LedgerGoalNotifications notifications;
    public LedgerGoalService(LedgerGoalRepository goals,LedgerConsumptionService consumption,LedgerGoalNotifications notifications) {this.goals=goals;this.consumption=consumption;this.notifications=notifications;}
    static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Seoul"));}
    private YearMonth month(String value) {
        try {
            if(value==null||!value.matches("\\d{4}-\\d{2}"))throw new IllegalArgumentException();
            var month=YearMonth.parse(value);
            if(month.getYear()<1900||month.isAfter(YearMonth.from(today()).plusMonths(1)))throw new IllegalArgumentException();
            return month;
        }catch(DateTimeException|IllegalArgumentException e){throw ServiceValues.error(HttpStatus.BAD_REQUEST,"다음 달까지의 목표 월을 선택해 주세요.");}
    }
    @Transactional(readOnly=true)
    public Map<String,Object> get(String user,String value) {
        var month=month(value);var goal=goals.goal(user,value);var settings=goals.settings(user);
        var result=new LinkedHashMap<String,Object>();
        result.put("month",value);result.put("amount",goal.amount());result.put("revision",goal.revision());
        result.put("previousAmount",goals.goal(user,month.minusMonths(1).toString()).amount());
        result.put("thresholdEnabled",settings.thresholdEnabled());result.put("reminderEnabled",settings.reminderEnabled());result.put("settingsRevision",settings.revision());
        return result;
    }
    @Transactional
    public Map<String,Object> save(String user,String value,LedgerGoalRequest request) {
        var month=month(value);
        if(request==null||request.expectedRevision()==null||request.settingsRevision()==null||request.expectedRevision()<0||request.settingsRevision()<0||request.expectedRevision()==Long.MAX_VALUE||request.settingsRevision()==Long.MAX_VALUE||request.thresholdEnabled()==null||request.reminderEnabled()==null)
            throw ServiceValues.error(HttpStatus.BAD_REQUEST,"소비 목표 설정을 확인해 주세요.");
        Long amount=null;
        if(request.amount()!=null&&!request.amount().isNull()) {
            if(!request.amount().isIntegralNumber()||!request.amount().canConvertToLong()||request.amount().longValue()<1||request.amount().longValue()>9_007_199_254_740_991L)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"목표 금액은 1원 이상의 정수로 입력해 주세요.");
            amount=request.amount().longValue();
        }
        goals.lockUser(user);var previous=goals.goal(user,value);var settings=goals.settings(user);
        if(previous.revision()!=request.expectedRevision()||settings.revision()!=request.settingsRevision())throw ServiceValues.error(HttpStatus.CONFLICT,"다른 기기에서 목표가 바뀌었어요. 최신 설정을 불러와 주세요.");
        int baseline=amount!=null&&month.equals(YearMonth.from(today()))?level(consumption.total(user,month,today()),amount):0;
        goals.save(user,value,amount,previous,Math.max(previous.notifiedLevel(),baseline));
        goals.saveSettings(user,request.thresholdEnabled(),request.reminderEnabled(),settings);
        notifications.cancelMonth(user,value,"ledger_goal_threshold");
        if(amount!=null)notifications.cancelMonth(user,value,"ledger_goal_reminder");
        if(!request.thresholdEnabled())notifications.cancelPending(user,"ledger_goal_threshold");
        if(!request.reminderEnabled())notifications.cancelPending(user,"ledger_goal_reminder");
        return get(user,value);
    }
    static int level(BigInteger total,long amount) {
        if(total.compareTo(BigInteger.valueOf(amount))>=0)return 100;
        return total.multiply(BigInteger.valueOf(100)).compareTo(BigInteger.valueOf(amount).multiply(BigInteger.valueOf(80)))>=0?80:0;
    }
    @Transactional
    public void evaluate(String user,ZonedDateTime time) {
        var now=time.withZoneSameInstant(ZoneId.of("Asia/Seoul"));var day=now.toLocalDate();var month=YearMonth.from(day);String key=month.toString();
        goals.lockUser(user);var settings=goals.settings(user);var goal=goals.goal(user,key);
        if(goal.amount()!=null) {
            int level=level(consumption.total(user,month,day),goal.amount());
            if(level>goal.notifiedLevel()) {
                goals.markLevel(user,key,level);
                if(settings.thresholdEnabled()&&goals.claimNotice(user,key,"threshold_"+level)) {
                    String title=level==100?"이번 달 소비 목표 금액에 도달했어요":"이번 달 소비 목표의 80%를 사용했어요";
                    notifications.send(user,key,"ledger_goal_threshold",title,month.getMonthValue()+"월 가계부에서 소비 내역과 남은 목표 금액을 확인해 보세요.");
                }
            }
        }
        String next=month.plusMonths(1).toString();
        if(settings.reminderEnabled()&&settings.revision()>0&&day.equals(month.atEndOfMonth())&&now.getHour()>=20&&goals.goal(user,next).amount()==null&&goals.claimNotice(user,next,"reminder"))
            notifications.send(user,next,"ledger_goal_reminder","내일이면 새로운 달이에요!",month.plusMonths(1).getMonthValue()+"월의 소비 목표 금액을 새롭게 설정해보세요!");
    }
}
