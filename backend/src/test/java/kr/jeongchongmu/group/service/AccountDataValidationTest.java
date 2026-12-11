package kr.jeongchongmu.group.service;

import java.util.*;
import java.util.function.Consumer;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class AccountDataValidationTest {
    SharedGroupAccessTest fixture;
    @BeforeEach void setup() throws Exception { fixture = new SharedGroupAccessTest(); fixture.setup(); }
    JsonNode data() { return fixture.document("friend", "dinner", 90000); }
    ObjectNode event(JsonNode data) { return (ObjectNode) data.path("events").get(0); }
    ObjectNode expense(JsonNode data) { return (ObjectNode) event(data).path("expenses").get(0); }
    ObjectNode item(JsonNode data) { return (ObjectNode) expense(data).path("items").get(0); }
    ResultActions save(long revision, JsonNode data) throws Exception {
        return fixture.mvc.perform(post("/api/account-data").header("Authorization", "Bearer owner").contentType("application/json")
            .content(fixture.mapper.writeValueAsString(Map.of("expectedRevision", revision, "data", data))));
    }
    void assertUnchanged() {
        assertEquals(0L, fixture.jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id='owner'", Long.class));
        assertEquals(1, fixture.jdbc.queryForObject("SELECT COUNT(*) FROM account_data WHERE user_id='owner'", Integer.class));
        assertEquals(0, fixture.jdbc.queryForObject("SELECT COUNT(*) FROM account_notification", Integer.class));
    }

    @Test void invalidAmountsDatesMembersAndTotalsAreRejectedWithoutWriting() throws Exception {
        List<Consumer<JsonNode>> invalid = List.of(
            d -> expense(d).put("amount", -1), d -> expense(d).put("amount", 0),
            d -> expense(d).put("amount", 1.5), d -> expense(d).put("amount", "90000"),
            d -> expense(d).put("amount", SettlementCalculation.MAX_WON + 1),
            d -> expense(d).put("date", "2026-02-30"), d -> expense(d).put("date", "not-a-date"),
            d -> expense(d).remove("date"), d -> expense(d).put("payer", "missing"),
            d -> item(d).put("amount", 1), d -> item(d).put("mode", "unknown"),
            d -> item(d).putArray("people").add("missing"),
            d -> item(d).putArray("people").add("a").add("a"),
            d -> item(d).putArray("exempt").add("a").add("b"),
            d -> event(d).put("closed", "false"),
            d -> event(d).withArray("expenses").add(expense(d).deepCopy()),
            d -> expense(d).put("roundId", "deleted-round"),
            d -> event(d).withArray("people").add(event(d).path("people").get(0).deepCopy())
        );
        for (var change : invalid) {
            var data = data(); change.accept(data);
            save(0, data).andExpect(status().isBadRequest());
            assertUnchanged();
        }
    }

    @Test void directAndRatioAllocationsAreValidatedOnTheServer() throws Exception {
        var direct = data();
        item(direct).put("mode", "direct").putObject("shares").put("a", 50000).put("b", 39999);
        save(0, direct).andExpect(status().isBadRequest()); assertUnchanged();
        item(direct).withObject("shares").put("b", 40000);
        save(0, direct).andExpect(status().isOk());
        var ratio = data();
        item(ratio).put("mode", "ratio").putObject("ratios").put("a", "60").put("b", "39.99");
        save(1, ratio).andExpect(status().isBadRequest());
        item(ratio).withObject("ratios").put("b", "40");
        save(1, ratio).andExpect(status().isOk());
    }

    @Test void closingFreezesExpensesMembersAndRoundsButAllowsPaymentConfirmationAndCancellation() throws Exception {
        var closed = data(); event(closed).put("closed", true);
        save(0, closed).andExpect(status().isOk());
        List<Consumer<JsonNode>> changes = List.of(
            d -> { expense(d).put("amount", 80000); item(d).put("amount", 80000); },
            d -> event(d).putArray("expenses"), d -> event(d).withArray("expenses").add(expense(d).deepCopy().put("id", "added")),
            d -> event(d).withArray("people").addObject().put("id", "new"),
            d -> event(d).putArray("rounds"), d -> event(d).put("closed", false)
        );
        for (var change : changes) {
            var changed = closed.deepCopy(); change.accept(changed);
            save(1, changed).andExpect(status().isConflict());
        }
        var deleted = closed.deepCopy();
        ((tools.jackson.databind.node.ArrayNode) deleted.path("events")).remove(0);
        save(1, deleted).andExpect(status().isConflict());
        var payment = event(closed).withArray("payments").addObject().put("id", "paid").put("from", "b").put("to", "a").put("amount", 45000).put("voided", false);
        save(1, closed).andExpect(status().isOk());
        payment.put("voided", true);
        save(2, closed).andExpect(status().isOk());
    }

    @Test void oneBadEventRollsBackTheWholeRevisionAndItsNotifications() throws Exception {
        var data = data(); event(data).put("closed", true);
        var second = event(data).deepCopy().put("id", "second");
        ((ObjectNode) second.path("expenses").get(0)).put("date", "2026-02-30");
        ((tools.jackson.databind.node.ArrayNode) data.path("events")).add(second);
        save(0, data).andExpect(status().isBadRequest()); assertUnchanged();
    }

    @Test void netSettlementCanConfirmCancelReconfirmAndFinalizeWithoutRewritingHistory() throws Exception {
        var data=data();event(data).put("closed",true).put("settlementMethod","net");
        save(0,data).andExpect(status().isOk());
        var wrong=data.deepCopy();
        event(wrong).withArray("payments").addObject().put("id","wrong").put("from","a").put("to","b").put("amount",45000);
        save(1,wrong).andExpect(status().isConflict());
        var payment=event(data).withArray("payments").addObject().put("id","first").put("from","b").put("to","a").put("amount",45000);
        save(1,data).andExpect(status().isOk());
        assertTrue(SettlementCalculation.transfers(event(data)).isEmpty());
        var changed=data.deepCopy();event(changed).put("settlementMethod","legacy");
        save(2,changed).andExpect(status().isConflict());
        changed=data.deepCopy();((ObjectNode)event(changed).path("payments").get(0)).put("amount",1);
        save(2,changed).andExpect(status().isConflict());
        changed=data.deepCopy();event(changed).putArray("payments");
        save(2,changed).andExpect(status().isConflict());
        payment.put("voided",true).put("voidedAt","2026-12-09T01:00:00Z");
        save(2,data).andExpect(status().isOk());
        assertEquals(45000,SettlementCalculation.transfers(event(data)).getFirst().amount());
        changed=data.deepCopy();event(changed).put("settlementFinalized",true);
        save(3,changed).andExpect(status().isConflict());
        event(data).withArray("payments").addObject().put("id","second").put("from","b").put("to","a").put("amount",45000);
        save(3,data).andExpect(status().isOk());
        event(data).put("settlementFinalized",true);
        save(4,data).andExpect(status().isOk());
        var stored=fixture.mapper.readTree(fixture.jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id='owner' ORDER BY revision DESC LIMIT 1",String.class));
        assertTrue(event(stored).path("settlementFinalized").asBoolean());
        assertEquals("net",event(stored).path("settlementMethod").asText());
        assertEquals(2,event(stored).path("payments").size());
        assertTrue(event(stored).path("payments").get(0).path("voided").asBoolean());
        assertTrue(SettlementCalculation.transfers(event(stored)).isEmpty());
        ((ObjectNode)event(data).path("payments").get(1)).put("voided",true);
        save(5,data).andExpect(status().isConflict());
    }

    @Test void invalidPaymentRecordsAreRejectedEvenWhenVoided() throws Exception {
        for (boolean voided : List.of(false, true)) {
            var data = data();
            event(data).withArray("payments").addObject().put("id", "bad").put("from", "missing").put("to", "a").put("amount", -1).put("voided", voided);
            save(0, data).andExpect(status().isBadRequest()); assertUnchanged();
        }
    }

    @Test void malformedNetAllocationWithANewPaymentReturnsValidationErrorInsteadOfServerError() throws Exception {
        var data=data();event(data).put("settlementMethod","net");
        item(data).put("mode","ratio").putObject("ratios").put("a","60").put("b","30");
        event(data).withArray("payments").addObject().put("id","new").put("from","b").put("to","a").put("amount",45000);
        save(0,data).andExpect(status().isBadRequest());assertUnchanged();
    }

    @Test void expenseNameLimitAppliesToNewEditsWhileUnchangedLegacyNamesRemainReadable() throws Exception {
        var data=data();expense(data).put("name","가".repeat(101));
        save(0,data).andExpect(status().isBadRequest());assertUnchanged();
        fixture.saveRaw("owner",1,data);
        ((tools.jackson.databind.node.ArrayNode)data.path("friends")).addObject().put("id","new").put("name","친구");
        save(1,data).andExpect(status().isOk());
        expense(data).put("name","가".repeat(102));save(2,data).andExpect(status().isBadRequest());
        expense(data).put("name","수정한 식사");save(2,data).andExpect(status().isOk());
    }

    @Test void simultaneousNetPaymentSavesAcceptOneRevisionAndKeepMembersReadOnly() throws Exception {
        String group=fixture.joinedGroup();
        var data=data();event(data).put("closed",true).put("settlementMethod","net");
        save(0,data).andExpect(status().isOk());
        fixture.mvc.perform(get("/api/shared-groups/"+group).header("Authorization","Bearer outsider")).andExpect(status().isNotFound());
        fixture.mvc.perform(post("/api/shared-groups/"+group).header("Authorization","Bearer member").contentType("application/json").content("{\"role\":\"owner\",\"payments\":[]}")).andExpect(status().isMethodNotAllowed());
        var paid=data.deepCopy();event(paid).withArray("payments").addObject().put("id","confirmed").put("from","b").put("to","a").put("amount",45000);
        var start=new java.util.concurrent.CountDownLatch(1);
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var attempts=new ArrayList<java.util.concurrent.Future<Integer>>();
            for(int i=0;i<2;i++)attempts.add(pool.submit(()->{start.await();return save(1,paid).andReturn().getResponse().getStatus();}));
            start.countDown();var statuses=new ArrayList<Integer>();for(var attempt:attempts)statuses.add(attempt.get(15,java.util.concurrent.TimeUnit.SECONDS));
            Collections.sort(statuses);assertEquals(List.of(200,409),statuses);
        }
        assertEquals(2,fixture.jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id='owner'",Integer.class));
        var visible=fixture.mapper.readTree(fixture.mvc.perform(get("/api/shared-groups/"+group).header("Authorization","Bearer member")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("net",visible.path("settlementMethod").asText());assertEquals(1,visible.path("payments").size());
        assertTrue(visible.path("readOnly").asBoolean());assertTrue(SettlementCalculation.transfers(visible).isEmpty());
        assertFalse(visible.toString().contains("private-friend"));
    }

    @Test void legitimateSponsoredZeroCostAlcoholRoundAndForeignExpensesRemainSupported() throws Exception {
        var sponsored = data(); expense(sponsored).put("sponsored", true);
        item(sponsored).putArray("people").add("a");
        save(0, sponsored).andExpect(status().isOk());

        var alcohol = data();
        var zero = item(alcohol).deepCopy().put("amount", 0);
        expense(alcohol).withArray("items").add(zero);
        item(alcohol).putArray("exempt").add("b");
        save(1, alcohol).andExpect(status().isOk());

        var trip = data();
        event(trip).put("id", "new-trip").put("type", "여행").put("travelCurrency", "JPY");
        event(trip).putArray("rounds").addObject().put("id", "first");
        expense(trip).put("roundId", "first").putObject("foreignPayment")
            .put("currency", "JPY").put("minorAmount", 10000).put("rate", "9").put("rateDate", "2026-12-01");
        // Adding a travel event keeps the existing dinner ledger; nonempty ledgers cannot be deleted.
        ((tools.jackson.databind.node.ArrayNode)trip.path("events")).add(event(alcohol).deepCopy());
        save(2, trip).andExpect(status().isOk());
    }

    @Test void alcoholConditionKeepsRatioOrDirectBaseAndServerCalculatesTheStoredItemsOnce() throws Exception {
        var ratio=data();
        expense(ratio).put("alcoholSplit",true).put("category","drinks");
        item(ratio).put("amount",60000).put("mode","ratio").putObject("ratios").put("a","60").put("b","40");
        var alcohol=expense(ratio).withArray("items").addObject().put("id","alcohol").put("name","술값").put("mode","equal").put("amount",30000);
        alcohol.putArray("people").add("a").add("b");alcohol.putArray("exempt").add("a");
        save(0,ratio).andExpect(status().isOk());
        assertEquals(54000L,SettlementCalculation.transfers(event(ratio)).getFirst().amount());
        var direct=ratio.deepCopy();
        item(direct).put("mode","direct").putObject("shares").put("a",20000).put("b",40000);
        save(1,direct).andExpect(status().isOk());
        assertEquals(70000L,SettlementCalculation.transfers(event(direct)).getFirst().amount());
        var stored=fixture.mapper.readTree(fixture.jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id='owner' ORDER BY revision DESC LIMIT 1",String.class));
        assertTrue(expense(stored).path("alcoholSplit").asBoolean());
        assertEquals("direct",item(stored).path("mode").asText());
        assertEquals(2,expense(stored).path("items").size());
    }

    @Test void anUnchangedLegacyEventDoesNotBlockAnUnrelatedAccountEdit() throws Exception {
        var legacy = data(); expense(legacy).remove("date");
        fixture.saveRaw("owner", 1, legacy);
        ((tools.jackson.databind.node.ArrayNode) legacy.path("friends")).addObject().put("name", "새 친구");
        save(1, legacy).andExpect(status().isOk());
        expense(legacy).put("name", "수정한 지출");
        save(2, legacy).andExpect(status().isBadRequest());
    }
}
