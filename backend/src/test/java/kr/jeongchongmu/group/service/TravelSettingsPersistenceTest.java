package kr.jeongchongmu.group.service;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class TravelSettingsPersistenceTest {
    SharedGroupAccessTest fixture;
    @BeforeEach void setup() throws Exception { fixture = new SharedGroupAccessTest(); fixture.setup(); }
    ResultActions save(long revision, JsonNode data) throws Exception {
        return fixture.mvc.perform(post("/api/account-data").header("Authorization", "Bearer owner").contentType("application/json")
            .content(fixture.mapper.writeValueAsString(Map.of("expectedRevision", revision, "data", data))));
    }
    ObjectNode event(JsonNode data) { return (ObjectNode) data.path("events").get(0); }
    ObjectNode trip(JsonNode data, String country, String currency) {
        return event(data).put("type", "여행").put("travelType", "overseas").put("travelCountry", country)
            .put("travelCountryName", country).put("travelCurrency", currency).put("travelRateMode", "auto");
    }
    ObjectNode payment(JsonNode data) {
        return (ObjectNode) event(data).path("expenses").get(0).path("foreignPayment");
    }

    @Test void sevenCountriesPersistWithCorrectCurrenciesAndCountryChangesAreRejected() throws Exception {
        var data = fixture.document("friend", "dinner", 90000);
        var first = event(data);
        first.put("type", "여행").put("travelType", "domestic").put("travelCurrency", "KRW");
        for (var entry : Map.of("JP", "JPY", "VN", "VND", "CN", "CNY", "US", "USD", "TH", "THB", "PH", "PHP", "TW", "TWD").entrySet()) {
            var clone = first.deepCopy().put("id", entry.getKey()).put("travelType", "overseas").put("travelCountry", entry.getKey())
                .put("travelCountryName", entry.getKey()).put("travelCurrency", entry.getValue()).put("travelRateMode", "auto");
            clone.putArray("expenses");
            eventArray(data).add(clone);
        }
        save(0, data).andExpect(status().isOk());
        assertTrue(fixture.jdbc.queryForObject("SELECT payload FROM account_data WHERE user_id='owner' AND revision=1", String.class).contains("VND"));
        first.put("travelType", "overseas").put("travelCurrency", "USD");
        save(1, data).andExpect(status().isConflict());
    }

    @Test void mismatchedCountryCurrencyAndIncompleteManualSettingsAreRejectedBeforeSaving() throws Exception {
        var data = fixture.document("friend", "dinner", 90000);
        var event = trip(data, "VN", "USD");
        event.putArray("expenses");
        save(0, data).andExpect(status().isBadRequest());
        event.put("travelCountry", "OTHER").put("travelCountryName", "프랑스").put("travelCurrency", "EUR");
        save(0, data).andExpect(status().isBadRequest());
        event.put("travelRateMode", "manual").put("travelManualRate", "0");
        save(0, data).andExpect(status().isBadRequest());
        event.put("travelManualRate", "1500").put("travelCountryName", " ");
        save(0, data).andExpect(status().isBadRequest());
        assertEquals(0L, fixture.jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id='owner'", Long.class));
    }

    @Test void manualRateAndSourceSurviveSaveAndInvalidConversionsCannotBeWritten() throws Exception {
        var data = fixture.document("friend", "dinner", 90000);
        var event = trip(data, "OTHER", "EUR").put("travelCountryName", "프랑스").put("travelRateMode", "manual").put("travelManualRate", "1500");
        ((ObjectNode) event.path("expenses").get(0)).putObject("foreignPayment")
            .put("currency", "EUR").put("minorAmount", 6000).put("rate", "1500").put("rateDate", "2026-12-01").put("source", "manual");
        save(0, data).andExpect(status().isOk());
        payment(data).put("rate", "1400");
        save(1, data).andExpect(status().isBadRequest());
        payment(data).put("rate", "1500").put("minorAmount", 6001);
        save(1, data).andExpect(status().isBadRequest());
        payment(data).put("minorAmount", 6000).put("source", "frankfurter");
        save(1, data).andExpect(status().isBadRequest());
        payment(data).put("source", "manual").put("rateDate", "2026-12-02");
        save(1, data).andExpect(status().isBadRequest());
        payment(data).put("rateDate", "2026-12-01");
        event.put("travelManualRate", "1600");
        save(1, data).andExpect(status().isConflict());
        assertEquals(1L, fixture.jdbc.queryForObject("SELECT revision FROM account_data_head WHERE user_id='owner'", Long.class));
    }

    @Test void zeroDecimalDongAndThreeDecimalCustomCurrencyUseTheCorrectUnit() throws Exception {
        var data = fixture.document("friend", "dinner", 90000);
        trip(data, "VN", "VND");
        ((ObjectNode) event(data).path("expenses").get(0)).putObject("foreignPayment")
            .put("currency", "VND").put("minorAmount", 1800000).put("rate", "0.05").put("rateDate", "2026-12-01").put("source", "frankfurter");
        save(0, data).andExpect(status().isOk());
        var custom = event(data).deepCopy().put("id", "kuwait").put("travelCountry", "OTHER").put("travelCountryName", "쿠웨이트")
            .put("travelCurrency", "KWD").put("travelRateMode", "manual").put("travelManualRate", "4500");
        ((ObjectNode) custom.path("expenses").get(0)).putObject("foreignPayment")
            .put("currency", "KWD").put("minorAmount", 20000).put("rate", "4500").put("rateDate", "2026-12-01").put("source", "manual");
        eventArray(data).add(custom);
        save(1, data).andExpect(status().isOk());
    }
    private tools.jackson.databind.node.ArrayNode eventArray(JsonNode data) {
        return (tools.jackson.databind.node.ArrayNode) data.path("events");
    }
}
