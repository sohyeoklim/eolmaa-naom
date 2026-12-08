package kr.jeongchongmu.ledger.service;

import java.math.BigInteger;
import java.time.*;
import java.util.*;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.ledger.repository.LedgerRepository;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

@Service
public class LedgerConsumptionService {
    private final LedgerRepository ledger;
    private final AccountDataRepository accounts;
    private final SharedGroupService sharing;
    public LedgerConsumptionService(LedgerRepository ledger,AccountDataRepository accounts,SharedGroupService sharing) { this.ledger=ledger;this.accounts=accounts;this.sharing=sharing; }
    @Transactional(readOnly=true)
    public BigInteger total(String user,YearMonth month,LocalDate today) {
        if(month.atDay(1).isAfter(today))return BigInteger.ZERO;
        var end=month.atEndOfMonth().isBefore(today)?month.atEndOfMonth():today;
        var total=ledger.spending(user,month.atDay(1),end).stream().map(entry->BigInteger.valueOf(entry.amount())).reduce(BigInteger.ZERO,BigInteger::add);
        var shared=sharing.list(user);
        var ownerMembers=new HashMap<String,String>();
        for(Object row:(List<?>)shared.get("owned")){var info=(Map<?,?>)row;ownerMembers.put((String)info.get("eventId"),(String)info.get("memberId"));}
        var events=new ArrayList<JsonNode>();accounts.document(user).path("events").forEach(events::add);
        for(Object event:(List<?>)shared.get("joined"))events.add((JsonNode)event);
        var seenGroups=new HashSet<String>();
        var seenExpenses=new HashSet<String>();
        for(var event:events) {
            String groupKey=event.path("sharing").path("id").isTextual()?"shared:"+event.path("sharing").path("id").asText():"owned:"+event.path("id").asText();
            if(!seenGroups.add(groupKey))continue;
            String member=memberId(event,user,ownerMembers.get(event.path("id").asText()));
            if(member==null)continue;
            for(var expense:event.path("expenses")) {
                try {
                    String date=expense.path("date").asText();
                    if(!date.matches("\\d{4}-\\d{2}-\\d{2}"))continue;
                    var day=LocalDate.parse(date);
                    if(!YearMonth.from(day).equals(month)||day.isAfter(today))continue;
                    String key=event.path("id").asText()+"\u0000"+expense.path("id").asText();
                    var shares=SettlementCalculation.expenseShares(expense,event.path("people"));
                    if(seenExpenses.add(key))total=total.add(BigInteger.valueOf(shares.get(member)));
                } catch(DateTimeException|IllegalArgumentException error) {
                    // Match the ledger: malformed original expenses are excluded, never guessed.
                }
            }
        }
        return total;
    }
    private String memberId(JsonNode event,String user,String ownerMember) {
        String linked=event.path("sharing").path("memberId").asText(ownerMember);
        var ids=new HashSet<String>();for(var person:event.path("people"))ids.add(person.path("id").asText());
        if(linked!=null)return ids.contains(linked)?linked:null;
        var matches=new ArrayList<String>();for(var person:event.path("people"))if(user.equals(person.path("userId").asText())||("self:"+user).equals(person.path("id").asText()))matches.add(person.path("id").asText());
        if(matches.size()==1)return matches.getFirst();
        var mapping=event.path("spendingMember");String mapped=mapping.path("memberId").asText();
        return !event.path("readOnly").asBoolean()&&user.equals(mapping.path("userId").asText())&&ids.contains(mapped)?mapped:null;
    }
}
