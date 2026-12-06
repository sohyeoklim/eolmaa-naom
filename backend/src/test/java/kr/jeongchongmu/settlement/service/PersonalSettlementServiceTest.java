package kr.jeongchongmu.settlement.service;

import java.util.*;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PersonalSettlementServiceTest {
 final ObjectMapper mapper=new ObjectMapper();
 ObjectNode event(){return (ObjectNode)mapper.valueToTree(Map.of("id","dinner","people",List.of(Map.of("id","a"),Map.of("id","b")),"expenses",List.of(Map.of("id","meal","payer","a","amount",120000,"items",List.of(Map.of("mode","equal","amount",120000,"people",List.of("a","b"))))),"payments",List.of()));}
 Map<String,Object> overview(ObjectNode event,List<?> owned){
  var accounts=mock(AccountDataRepository.class);var sharing=mock(SharedGroupService.class);
  when(accounts.document("user")).thenReturn(mapper.valueToTree(Map.of("events",List.of(event))));
  when(sharing.list("user")).thenReturn(Map.of("owned",owned,"joined",List.of()));
  return new PersonalSettlementService(accounts,sharing).overview("user");
 }
 @Test void explicitOwnerMappingMatchesTheLedgerAndCancellationRestoresOutstanding(){
  var event=event();event.putObject("spendingMember").put("userId","user").put("memberId","a");
  assertEquals("60000",overview(event,List.of()).get("receive"));
  var payment=event.withArray("payments").addObject().put("id","paid").put("from","b").put("to","a").put("amount",60000);
  assertEquals("0",overview(event,List.of()).get("receive"));
  payment.put("voided",true);assertEquals("60000",overview(event,List.of()).get("receive"));
 }
 @Test void unidentifiedMembersAreNotGuessedAndSharingBindingOverridesPrivateMapping(){
  var event=event();var result=overview(event,List.of());
  assertEquals("0",result.get("receive"));assertEquals(false,((Map<?,?>)((List<?>)result.get("items")).getFirst()).get("valid"));
  event.putObject("spendingMember").put("userId","user").put("memberId","a");
  assertEquals("60000",overview(event,List.of(Map.of("eventId","dinner","memberId","b"))).get("pay"));
 }
}
