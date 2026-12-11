package kr.jeongchongmu.settlement.service;

import java.nio.file.*;
import java.util.*;
import kr.jeongchongmu.settlement.dto.SettlementTransfer;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;
import static org.junit.jupiter.api.Assertions.*;

class SettlementCalculationTest {
    final ObjectMapper mapper=new ObjectMapper();
    @Test void matchesFrontendGoldenCasesAndNeverMutatesTheLedger() throws Exception {
        var fixture=mapper.readTree(Files.readString(Path.of("../docs/testing/settlement-cases.json")));
        for(var sample:fixture.path("cases")){
            var event=(ObjectNode)fixture.path("event").deepCopy();
            for(var property:sample.path("patch").properties())event.set(property.getKey(),property.getValue());
            var before=event.deepCopy();var expected=new ArrayList<SettlementTransfer>();
            for(var t:sample.path("transfers"))expected.add(new SettlementTransfer(t.path("from").asText(),t.path("to").asText(),t.path("amount").asLong()));
            assertEquals(sample.path("method").asText(),SettlementCalculation.method(event),sample.path("name").asText());
            assertEquals(expected,SettlementCalculation.transfers(event),sample.path("name").asText());
            assertEquals(before,event);
        }
    }
    @Test void confirmingInReverseOrderKeepsTheOtherTransfersAndVoidingRestoresThem() throws Exception {
        var fixture=mapper.readTree(Files.readString(Path.of("../docs/testing/settlement-cases.json")));
        var event=(ObjectNode)fixture.path("event").deepCopy();event.put("settlementMethod","net");
        var transfers=SettlementCalculation.transfers(event);
        for(int i=transfers.size()-1;i>=0;i--){
            var transfer=transfers.get(i);
            event.withArray("payments").addObject().put("id","paid"+i).put("from",transfer.from()).put("to",transfer.to()).put("amount",transfer.amount());
            assertEquals(transfers.subList(0,i),SettlementCalculation.transfers(event));
        }
        ((ObjectNode)event.path("payments").get(0)).put("voided",true);
        assertEquals(List.of(transfers.getLast()),SettlementCalculation.transfers(event));
    }
}
