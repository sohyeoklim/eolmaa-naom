package kr.jeongchongmu.group.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

/** Travel metadata and currency conversion contracts stored in the existing account ledger. */
final class TravelSettingsValidation {
    private static final Map<String, String> COUNTRY_CURRENCIES = Map.of(
        "JP", "JPY", "VN", "VND", "CN", "CNY", "US", "USD", "TH", "THB", "PH", "PHP", "TW", "TWD");
    private static final List<String> SETTINGS = List.of("travelType", "travelCountry", "travelCountryName", "travelRateMode", "travelManualRate");
    private TravelSettingsValidation() {}

    static void validate(JsonNode before, JsonNode event) {
        if (before != null && before.has("travelType")) {
            for (String field : SETTINGS)
                require(before.path(field).equals(event.path(field)), HttpStatus.CONFLICT,
                    "여행을 만든 뒤에는 여행 구분·나라·환율 설정을 바꿀 수 없어요.");
        }
        if (!event.has("travelType")) return; // Existing trips and old clients retain their original behavior.
        String type = event.path("travelType").asText();
        String currency = event.path("travelCurrency").asText();
        require(Set.of("domestic", "overseas").contains(type), "국내여행 또는 해외여행을 선택해 주세요.");
        if (type.equals("domestic")) {
            require(currency.equals("KRW"), "국내여행은 원화로 기록해 주세요.");
            return;
        }
        String country = event.path("travelCountry").asText();
        String name = event.path("travelCountryName").asText();
        boolean custom = country.equals("OTHER");
        require(custom || COUNTRY_CURRENCIES.containsKey(country), "여행할 나라를 확인해 주세요.");
        require(!name.isBlank() && name.length() <= 80, "나라 이름을 80자 이내로 입력해 주세요.");
        require(currency.matches("[A-Z]{3}") && !currency.equals("KRW"), "외화 통화 코드를 확인해 주세요.");
        require(custom || currency.equals(COUNTRY_CURRENCIES.get(country)), "여행할 나라의 통화를 확인해 주세요.");
        String mode = event.path("travelRateMode").asText();
        require(Set.of("auto", "manual").contains(mode) && (!custom || mode.equals("manual")), "환율 입력 방식을 확인해 주세요.");
        if (mode.equals("manual")) rate(event.path("travelManualRate").asText());
        for (var expense : event.path("expenses")) validatePayment(expense, currency, event, mode);
    }

    private static void validatePayment(JsonNode expense, String currency, JsonNode event, String mode) {
        JsonNode payment = expense.path("foreignPayment");
        require(payment.isObject() && currency.equals(payment.path("currency").asText()), "지출의 결제 통화를 확인해 주세요.");
        JsonNode minor = payment.path("minorAmount");
        require(minor.isIntegralNumber() && minor.canConvertToLong() && minor.longValue() > 0 && minor.longValue() <= 9007199254740991L,
            "외화 결제 금액의 범위를 확인해 주세요.");
        BigDecimal exchangeRate = rate(payment.path("rate").asText());
        if (mode.equals("manual"))
            require(exchangeRate.compareTo(rate(event.path("travelManualRate").asText())) == 0 && payment.path("source").asText().equals("manual"),
                "직접 입력한 여행 환율을 확인해 주세요.");
        String date = payment.path("rateDate").asText();
        try {
            require(date.matches("\\d{4}-\\d{2}-\\d{2}") && !LocalDate.parse(date).isAfter(LocalDate.parse(expense.path("date").asText())),
                "환율 적용일을 확인해 주세요.");
        } catch (java.time.DateTimeException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "환율 적용일을 확인해 주세요.");
        }
        int digits = 2;
        try { digits = Math.max(0, Currency.getInstance(currency).getDefaultFractionDigits()); } catch (IllegalArgumentException ignored) {}
        BigDecimal won = BigDecimal.valueOf(minor.longValue()).movePointLeft(digits).multiply(exchangeRate).setScale(0, RoundingMode.HALF_UP);
        require(won.compareTo(BigDecimal.valueOf(expense.path("amount").longValue())) == 0, "외화 결제 금액과 원화 정산액을 확인해 주세요.");
    }

    private static BigDecimal rate(String value) {
        require(value.matches("\\d{1,9}(?:\\.\\d{1,12})?"), "환율은 소수점 12자리 이내로 입력해 주세요.");
        BigDecimal number = new BigDecimal(value);
        require(number.signum() > 0, "환율은 0보다 크게 입력해 주세요.");
        return number;
    }
    private static void require(boolean valid, String message) { require(valid, HttpStatus.BAD_REQUEST, message); }
    private static void require(boolean valid, HttpStatus status, String message) {
        if (!valid) throw new ResponseStatusException(status, message);
    }
}
