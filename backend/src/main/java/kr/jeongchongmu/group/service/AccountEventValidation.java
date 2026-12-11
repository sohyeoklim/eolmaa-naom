package kr.jeongchongmu.group.service;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.*;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Validates the same monetary records consumed by the app before storing an account revision. */
final class AccountEventValidation {
    private AccountEventValidation() {}

    static boolean emptyForDeletion(JsonNode event) {
        if(event==null||event.path("settlementFinalized").asBoolean()||!event.path("expenses").isArray()||!event.path("expenses").isEmpty()
                ||!event.path("payments").isArray()||!event.path("payments").isEmpty())return false;
        for(var revision:event.path("revisions"))
            if(!revision.path("expenses").isEmpty()||!revision.path("payments").isEmpty())return false;
        return true;
    }

    static void validate(JsonNode before, JsonNode event) {
        // Unchanged legacy records must not prevent saving a different group.
        if (event.equals(before)) return;
        validateSettlementMethod(before,event);
        if (before != null && before.path("closed").asBoolean()) {
            require(event.path("closed").asBoolean(), HttpStatus.CONFLICT, "종료한 모임을 다시 열 수 없어요.");
            for (String field : List.of("expenses", "people", "rounds", "activeRoundId", "memberHistory"))
                require(before.path(field).equals(event.path(field)), HttpStatus.CONFLICT,
                    "종료한 모임의 지출과 멤버는 변경할 수 없어요.");
        }
        optionalBoolean(event, "closed");
        require(event.path("people").isArray() && event.path("expenses").isArray() && event.path("payments").isArray(),
            "모임의 멤버·지출·송금 목록을 확인해 주세요.");
        Set<String> members = identifiers(event.path("people"), "멤버");
        identifiers(event.path("expenses"), "지출");
        identifiers(event.path("payments"), "송금");
        Set<String> rounds = Set.of();
        if (event.has("rounds")) {
            require(event.path("rounds").isArray(), "차수 목록을 확인해 주세요.");
            rounds = identifiers(event.path("rounds"), "차수");
        }
        for (var expense : event.path("expenses")) {
            JsonNode oldExpense=null;
            if(before!=null)for(var old:before.path("expenses"))if(old.path("id").equals(expense.path("id"))){oldExpense=old;break;}
            if(expense.has("name")&&(oldExpense==null||!oldExpense.path("name").equals(expense.path("name"))))
                require(expense.path("name").isTextual()&&expense.path("name").asText().strip().length()<=100,"지출 이름은 100자 이내로 입력해 주세요.");
            date(expense.path("date"));
            member(expense.path("payer"), members);
            money(expense.path("amount"), true);
            optionalBoolean(expense, "sponsored");
            if (!rounds.isEmpty() || expense.hasNonNull("roundId"))
                require(rounds.contains(text(expense.path("roundId"))), "지출의 차수를 확인해 주세요.");
            require(expense.path("items").isArray() && !expense.path("items").isEmpty(), "지출의 분배 항목을 확인해 주세요.");
            long total = 0;
            for (var item : expense.path("items")) {
                require(item.isObject(), "분배 항목을 확인해 주세요.");
                long cost = money(item.path("amount"), false);
                require(total <= SettlementCalculation.MAX_WON - cost, "분배 금액이 너무 커요.");
                total += cost;
                String mode = item.path("mode").asText("equal");
                require(Set.of("equal", "direct", "ratio").contains(mode), "분배 방식을 확인해 주세요.");
                if (mode.equals("direct")) {
                    require(item.path("shares").isObject() && !item.path("shares").isEmpty(), "멤버별 부담액을 확인해 주세요.");
                    long sum = 0;
                    for (var entry : item.path("shares").properties()) {
                        require(members.contains(entry.getKey()), "부담 멤버를 확인해 주세요.");
                        long share = money(entry.getValue(), false);
                        require(sum <= SettlementCalculation.MAX_WON - share, "분배 금액이 너무 커요.");
                        sum += share;
                    }
                    require(sum == cost, "멤버별 부담액 합계가 항목 금액과 달라요.");
                } else {
                    Set<String> covered = memberList(item.path("people"), members);
                    require(!covered.isEmpty(), "부담 멤버를 선택해 주세요.");
                    if (mode.equals("ratio")) require(item.path("ratios").isObject(), "멤버별 비율을 확인해 주세요.");
                    else if (item.has("exempt")) {
                        Set<String> excluded = memberList(item.path("exempt"), members);
                        require(covered.containsAll(excluded) && excluded.size() < covered.size(), "비용을 제외할 멤버를 확인해 주세요.");
                    }
                }
            }
            require(total == expense.path("amount").longValue(), "분배 항목 합계가 결제 금액과 달라요.");
        }
        for (var payment : event.path("payments")) {
            member(payment.path("from"), members);
            member(payment.path("to"), members);
            require(!payment.path("from").equals(payment.path("to")), "송금하는 사람과 받는 사람을 확인해 주세요.");
            money(payment.path("amount"), true);
            optionalBoolean(payment, "voided");
        }
        try {
            validatePaymentHistory(before,event);
            SettlementCalculation.transfers(event);
        }
        catch (IllegalArgumentException | ArithmeticException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지출의 금액·부담 비율·송금 기록을 확인해 주세요.");
        }
    }

    private static void validateSettlementMethod(JsonNode before,JsonNode event) {
        String method;
        try{method=SettlementCalculation.method(event);}
        catch(IllegalArgumentException error){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"정산 방식을 확인해 주세요.");}
        if(before==null)return;
        boolean frozen=before.has("settlementMethod")||before.path("settlementFinalized").asBoolean()||!before.path("payments").isEmpty();
        for(var revision:before.path("revisions"))if(!revision.path("payments").isEmpty())frozen=true;
        require(!frozen||SettlementCalculation.method(before).equals(method),HttpStatus.CONFLICT,"입금 이력이 있는 모임의 정산 방식은 바꿀 수 없어요.");
    }

    private static void validatePaymentHistory(JsonNode before,JsonNode event) {
        var old=new LinkedHashMap<String,JsonNode>();
        if(before!=null)for(var payment:before.path("payments"))old.put(payment.path("id").asText(),payment);
        var current=new HashMap<String,JsonNode>();
        for(var payment:event.path("payments"))current.put(payment.path("id").asText(),payment);
        for(var entry:old.entrySet()){
            var next=current.get(entry.getKey());
            require(next!=null,HttpStatus.CONFLICT,"기존 입금 기록은 삭제할 수 없어요. 확인 취소를 이용해 주세요.");
            var original=((ObjectNode)entry.getValue()).deepCopy();var changed=((ObjectNode)next).deepCopy();
            original.remove(List.of("voided","voidedAt"));changed.remove(List.of("voided","voidedAt"));
            require(original.equals(changed)&&(!entry.getValue().path("voided").asBoolean()||next.path("voided").asBoolean()),HttpStatus.CONFLICT,"기존 입금 내역의 금액과 대상은 바꿀 수 없어요.");
        }
        if(!event.path("settlementMethod").asText().equals("net"))return;
        var scratch=((ObjectNode)event).deepCopy();var payments=scratch.putArray("payments");
        for(var payment:event.path("payments"))if(old.containsKey(payment.path("id").asText()))payments.add(payment);
        for(var payment:event.path("payments"))if(!old.containsKey(payment.path("id").asText())){
            require(!payment.path("voided").asBoolean(),HttpStatus.CONFLICT,"확인할 송금 내역을 다시 선택해 주세요.");
            boolean matches=SettlementCalculation.transfers(scratch).stream().anyMatch(value->value.from().equals(payment.path("from").asText())&&value.to().equals(payment.path("to").asText())&&value.amount()==payment.path("amount").asLong());
            require(matches,HttpStatus.CONFLICT,"송금 내역이 바뀌었어요. 최신 내역을 확인해 주세요.");
            payments.add(payment);
        }
    }

    private static Set<String> identifiers(JsonNode values, String label) {
        var ids = new HashSet<String>();
        for (var value : values)
            require(value.isObject() && ids.add(text(value.path("id"))), label + " ID가 없거나 중복되었어요.");
        return ids;
    }

    private static Set<String> memberList(JsonNode values, Set<String> members) {
        require(values.isArray(), "부담 멤버 목록을 확인해 주세요.");
        var ids = new HashSet<String>();
        for (var value : values) {
            member(value, members);
            require(ids.add(value.textValue()), "부담 멤버가 중복되었어요.");
        }
        return ids;
    }

    private static void member(JsonNode value, Set<String> members) {
        require(members.contains(text(value)), "모임에 없는 멤버가 포함되어 있어요.");
    }

    private static String text(JsonNode value) {
        require(value.isTextual() && !value.textValue().isBlank() && value.textValue().length() <= 128, "기록의 ID를 확인해 주세요.");
        return value.textValue();
    }

    private static long money(JsonNode value, boolean positive) {
        require(value.isIntegralNumber() && value.canConvertToLong(), "금액은 원 단위 정수로 입력해 주세요.");
        long amount = value.longValue();
        require(amount >= (positive ? 1 : 0) && amount <= SettlementCalculation.MAX_WON, "금액 범위를 확인해 주세요.");
        return amount;
    }

    private static void date(JsonNode value) {
        require(value.isTextual() && value.textValue().matches("\\d{4}-\\d{2}-\\d{2}"), "지출 날짜를 확인해 주세요.");
        try { LocalDate.parse(value.textValue()); }
        catch (DateTimeException error) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "지출 날짜를 확인해 주세요."); }
    }

    private static void optionalBoolean(JsonNode value, String field) {
        require(!value.has(field) || value.path(field).isBoolean(), "기록의 상태를 확인해 주세요.");
    }

    private static void require(boolean valid, String message) { require(valid, HttpStatus.BAD_REQUEST, message); }
    private static void require(boolean valid, HttpStatus status, String message) {
        if (!valid) throw new ResponseStatusException(status, message);
    }
}
