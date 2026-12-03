package kr.jeongchongmu.settlement.service;

import java.math.BigInteger;
import java.util.*;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.user.repository.AccountDataRepository;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

@Service
public class PersonalSettlementService {
 private final AccountDataRepository accounts;private final SharedGroupService sharing;
 public PersonalSettlementService(AccountDataRepository accounts,SharedGroupService sharing){this.accounts=accounts;this.sharing=sharing;}
 public Map<String,Object> overview(String user){
  var rows=new ArrayList<Map<String,Object>>();var events=new ArrayList<JsonNode>();for(var event:accounts.document(user).path("events"))events.add(event);
  var shared=sharing.list(user);for(Object event:(List<?>)shared.get("joined"))events.add((JsonNode)event);
  var ownMembers=new HashMap<String,String>();for(Object row:(List<?>)shared.get("owned")){var info=(Map<?,?>)row;ownMembers.put((String)info.get("eventId"),(String)info.get("memberId"));}
  BigInteger paying=BigInteger.ZERO,receiving=BigInteger.ZERO;
  for(var event:events){String member=event.path("sharing").path("memberId").asText(ownMembers.getOrDefault(event.path("id").asText(),"self:"+user));BigInteger pay=BigInteger.ZERO,receive=BigInteger.ZERO;var transfers=new ArrayList<Map<String,Object>>();boolean valid=true;
   try{for(var transfer:SettlementCalculation.transfers(event)){if(transfer.from().equals(member))pay=pay.add(BigInteger.valueOf(transfer.amount()));if(transfer.to().equals(member))receive=receive.add(BigInteger.valueOf(transfer.amount()));transfers.add(Map.of("from",transfer.from(),"to",transfer.to(),"amount",transfer.amount()));}}catch(IllegalArgumentException e){valid=false;}
   boolean completed=event.path("settlementFinalized").asBoolean();var row=new LinkedHashMap<String,Object>();row.put("id",event.path("id").asText());row.put("name",event.path("name").asText());row.put("completed",completed);row.put("closed",event.path("closed").asBoolean());row.put("valid",valid);row.put("pay",pay.toString());row.put("receive",receive.toString());row.put("transfers",transfers);rows.add(row);
   if(valid&&!completed){paying=paying.add(pay);receiving=receiving.add(receive);}
  }return Map.of("items",rows,"pay",paying.toString(),"receive",receiving.toString());
 }
}
