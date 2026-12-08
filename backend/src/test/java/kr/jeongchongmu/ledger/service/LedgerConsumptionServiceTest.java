package kr.jeongchongmu.ledger.service;

import java.math.BigInteger;
import java.time.*;
import java.util.*;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.ledger.dto.LedgerEntry;
import kr.jeongchongmu.ledger.repository.LedgerRepository;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class LedgerConsumptionServiceTest {
    final ObjectMapper mapper=new ObjectMapper();
    ObjectNode event(String id,String member) {
        return (ObjectNode)mapper.valueToTree(Map.of("id",id,"people",List.of(Map.of("id",member),Map.of("id","b"),Map.of("id","c"),Map.of("id","d")),"expenses",List.of(Map.of("id","meal","amount",120000,"payer","b","date","2026-12-01","items",List.of(Map.of("mode","equal","amount",120000,"people",List.of(member,"b","c","d"))))),"payments",List.of(Map.of("from",member,"to","b","amount",30000))));
    }
    @Test void matchesPersonalPlusOwnGroupShareWithBindingsDeduplicationAndExcludedSnapshots() {
        var ledger=mock(LedgerRepository.class);var accounts=mock(AccountDataRepository.class);var sharing=mock(SharedGroupService.class);
        var owned=event("owned","self:alice");var missing=event("missing","unknown");var joined=event("shared:g","member");joined.set("sharing",mapper.valueToTree(Map.of("id","g","memberId","member")));
        var stale=event("old","member");stale.set("sharing",mapper.valueToTree(Map.of("id","g","memberId","member")));
        var malformed=event("bad","self:alice");((ObjectNode)malformed.path("expenses").get(0)).put("date","2026-02-30");
        when(accounts.document("alice")).thenReturn(mapper.valueToTree(Map.of("events",List.of(owned,missing,stale,malformed))));
        when(sharing.list("alice")).thenReturn(Map.of("owned",List.of(),"joined",List.of(joined)));
        when(ledger.spending(eq("alice"),any(),any())).thenReturn(List.of(new LedgerEntry("personal",1,"expense",5000,"cafe","2026-12-01","커피","")));
        var service=new LedgerConsumptionService(ledger,accounts,sharing);
        assertEquals(BigInteger.valueOf(65000),service.total("alice",YearMonth.of(2026,12),LocalDate.of(2026,12,8)));
        assertEquals(BigInteger.ZERO,service.total("alice",YearMonth.of(2027,1),LocalDate.of(2026,12,8)));
    }
    @Test void sponsoredDirectRatioAndExplicitOwnerMappingUseActualConsumptionRatherThanFullPayment() {
        var ledger=mock(LedgerRepository.class);var accounts=mock(AccountDataRepository.class);var sharing=mock(SharedGroupService.class);
        when(ledger.spending(anyString(),any(),any())).thenReturn(List.of());
        var event=event("owned","a");
        event.set("expenses",mapper.valueToTree(List.of(
            Map.of("id","gift","amount",90000,"date","2026-12-01","payer","b","sponsored",true),
            Map.of("id","direct","amount",100,"date","2026-12-01","payer","a","items",List.of(Map.of("mode","direct","amount",100,"shares",Map.of("a",20,"b",80)))),
            Map.of("id","ratio","amount",101,"date","2026-12-01","payer","b","items",List.of(Map.of("mode","ratio","amount",101,"people",List.of("a","b"),"ratios",Map.of("a","25","b","75")))),
            Map.of("id","future","amount",99999,"date","2026-12-09","payer","a","sponsored",true))));
        when(accounts.document("alice")).thenReturn(mapper.valueToTree(Map.of("events",List.of(event))));
        when(sharing.list("alice")).thenReturn(Map.of("owned",List.of(Map.of("eventId","owned","memberId","a")),"joined",List.of()));
        assertEquals(BigInteger.valueOf(45),new LedgerConsumptionService(ledger,accounts,sharing).total("alice",YearMonth.of(2026,12),LocalDate.of(2026,12,8)));
    }
}
