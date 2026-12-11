package kr.jeongchongmu.settlement.service;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.*;
import kr.jeongchongmu.settlement.dto.SettlementTransfer;
import tools.jackson.databind.JsonNode;

/** Matches settlement.js: versioned net plans, legacy debts and confirmed payments. */
public final class SettlementCalculation {
    public static final long MAX_WON = 9_007_199_254_740_991L;
    private static final BigInteger RATIO_SCALE = BigInteger.valueOf(10_000);

    private record Part(int member, long amount, long remainder) {}
    private record Frame(int member, Iterator<Integer> targets) {}
    private record NetPosition(int member, BigInteger amount) {}

    private final List<String> ids = new ArrayList<>();
    private final Map<String, Integer> positions = new HashMap<>();
    private final List<Map<Integer, BigInteger>> debts = new ArrayList<>();

    private SettlementCalculation(JsonNode people) {
        for (var person : people) {
            String id = person.path("id").asText();
            check(!id.isBlank() && positions.putIfAbsent(id, ids.size()) == null);
            ids.add(id);
            debts.add(new TreeMap<>());
        }
    }

    public static List<SettlementTransfer> transfers(JsonNode event) {
        check(event.path("people").isArray() && event.path("expenses").isArray());
        return new SettlementCalculation(event.path("people")).calculate(event);
    }

    public static String method(JsonNode event) {
        if (event.has("settlementMethod")) {
            String method=event.path("settlementMethod").asText();
            check(Set.of("net","legacy").contains(method));
            return method;
        }
        if(event.path("settlementFinalized").asBoolean()||!event.path("payments").isEmpty())return "legacy";
        for(var revision:event.path("revisions"))if(!revision.path("payments").isEmpty())return "legacy";
        return "net";
    }

    private void netPlan(long[] paid,long[] owed) {
        var payers=new ArrayList<NetPosition>();var receivers=new ArrayList<NetPosition>();
        for(int i=0;i<ids.size();i++){
            var balance=BigInteger.valueOf(paid[i]).subtract(BigInteger.valueOf(owed[i]));
            if(balance.signum()<0)payers.add(new NetPosition(i,balance.negate()));
            if(balance.signum()>0)receivers.add(new NetPosition(i,balance));
            debts.get(i).clear();
        }
        var order=Comparator.comparing(NetPosition::amount).reversed().thenComparingInt(NetPosition::member);
        while(!payers.isEmpty()&&!receivers.isEmpty()){
            payers.sort(order);receivers.sort(order);
            int from=0,to=0;boolean matched=false;
            for(int i=0;i<payers.size()&&!matched;i++)for(int j=0;j<receivers.size();j++)if(payers.get(i).amount().equals(receivers.get(j).amount())){from=i;to=j;matched=true;break;}
            var payer=payers.get(from);var receiver=receivers.get(to);var amount=payer.amount().min(receiver.amount());
            addDebt(payer.member(),receiver.member(),amount);
            if(payer.amount().equals(amount))payers.remove(from);else payers.set(from,new NetPosition(payer.member(),payer.amount().subtract(amount)));
            if(receiver.amount().equals(amount))receivers.remove(to);else receivers.set(to,new NetPosition(receiver.member(),receiver.amount().subtract(amount)));
        }
        check(payers.isEmpty()&&receivers.isEmpty());
    }

    /** Individual consumption uses original expense shares, independently of payments. */
    public static Map<String,Long> expenseShares(JsonNode expense,JsonNode people) {
        check(people.isArray());
        var calculation=new SettlementCalculation(people);
        int payer=calculation.member(expense.path("payer").asText());
        long amount=money(expense.path("amount"));check(amount>0);
        long[] shares=new long[calculation.ids.size()];
        if(expense.path("sponsored").asBoolean())shares[payer]=amount;
        else {
            check(expense.path("items").isArray()&&!expense.path("items").isEmpty());
            long total=0;
            for(var item:expense.path("items")) {
                long cost=money(item.path("amount"));total=addWon(total,cost);
                calculation.allocate(item,cost,shares);
            }
            check(total==amount);
        }
        var result=new LinkedHashMap<String,Long>();
        for(int i=0;i<shares.length;i++)result.put(calculation.ids.get(i),shares[i]);
        return result;
    }

    private List<SettlementTransfer> calculate(JsonNode event) {
        long[] paid = new long[ids.size()];
        long[] owed = new long[ids.size()];
        for (var expense : event.path("expenses")) {
            int payer = member(expense.path("payer").asText());
            long amount = money(expense.path("amount"));
            check(amount > 0);
            paid[payer] = addWon(paid[payer], amount);
            long[] shares = new long[ids.size()];
            if (expense.path("sponsored").asBoolean()) {
                shares[payer] = amount;
            } else {
                long sum = 0;
                for (var item : expense.path("items")) {
                    long cost = money(item.path("amount"));
                    sum = addWon(sum, cost);
                    allocate(item, cost, shares);
                }
                check(sum == amount);
            }
            for (int i = 0; i < shares.length; i++) {
                owed[i] = addWon(owed[i], shares[i]);
                addDebt(i, payer, BigInteger.valueOf(shares[i]));
            }
        }
        if(method(event).equals("net"))netPlan(paid,owed);
        for (var payment : event.path("payments")) {
            if (payment.path("voided").asBoolean()) continue;
            int from = member(payment.path("from").asText()), to = member(payment.path("to").asText());
            long amount = money(payment.path("amount"));
            check(from != to && amount > 0);
            addDebt(from, to, BigInteger.valueOf(-amount));
        }
        List<Integer> cycle;
        while (!(cycle = findCycle()).isEmpty()) {
            BigInteger minimum = null;
            for (int i = 0; i < cycle.size(); i++) {
                var amount = debts.get(cycle.get(i)).get(cycle.get((i + 1) % cycle.size()));
                minimum = minimum == null ? amount : minimum.min(amount);
            }
            for (int i = 0; i < cycle.size(); i++) addDebt(cycle.get(i), cycle.get((i + 1) % cycle.size()), minimum.negate());
        }
        var result = new ArrayList<SettlementTransfer>();
        for (int i = 0; i < ids.size(); i++) {
            var balance = BigInteger.ZERO;
            for (var edge : debts.get(i).entrySet()) {
                balance = balance.add(edge.getValue());
                if (edge.getValue().signum() > 0) result.add(new SettlementTransfer(ids.get(i), ids.get(edge.getKey()), safe(edge.getValue())));
            }
            safe(balance);
        }
        return result;
    }

    private void allocate(JsonNode item, long amount, long[] shares) {
        String mode = item.path("mode").asText();
        if (mode.equals("direct")) {
            var entries = item.path("shares").properties();
            check(!entries.isEmpty());
            long sum = 0;
            for (var entry : entries) {
                int member = member(entry.getKey());
                long share = money(entry.getValue());
                sum = addWon(sum, share);
                shares[member] = addWon(shares[member], share);
            }
            check(sum == amount);
            return;
        }
        var members = new TreeSet<Integer>();
        var excluded = new HashSet<Integer>();
        if (!mode.equals("ratio")) for (var value : item.path("exempt")) excluded.add(member(value.asText()));
        var covered = new HashSet<Integer>();
        for (var p : item.path("people")) {
            int member = member(p.asText());
            covered.add(member);
            if (!excluded.contains(member)) check(members.add(member));
        }
        check(!members.isEmpty() && covered.containsAll(excluded));
        if (mode.equals("ratio")) {
            allocateRatios(item.path("ratios"), amount, shares, members);
            return;
        }
        int index = 0;
        for (int member : members) shares[member] = addWon(shares[member], amount / members.size() + (index++ < amount % members.size() ? 1 : 0));
    }

    private void allocateRatios(JsonNode ratios, long amount, long[] shares, Set<Integer> members) {
        check(ratios.size() == members.size());
        long totalUnits = 0, totalShares = 0;
        var parts = new ArrayList<Part>();
        for (int member : members) {
            String ratio = ratios.path(ids.get(member)).asText().trim();
            check(ratio.matches("[0-9]+(\\.[0-9]{1,2})?"));
            BigDecimal percent = new BigDecimal(ratio);
            check(percent.compareTo(BigDecimal.valueOf(100)) <= 0);
            long units = percent.movePointRight(2).longValueExact();
            totalUnits += units;
            var portion = BigInteger.valueOf(amount).multiply(BigInteger.valueOf(units)).divideAndRemainder(RATIO_SCALE);
            long whole = portion[0].longValueExact();
            totalShares = addWon(totalShares, whole);
            parts.add(new Part(member, whole, portion[1].longValueExact()));
        }
        check(totalUnits == 10_000);
        parts.sort(Comparator.comparingLong(Part::remainder).reversed().thenComparingInt(Part::member));
        for (int i = 0; i < parts.size(); i++) {
            var part = parts.get(i);
            shares[part.member()] = addWon(shares[part.member()], part.amount() + (i < amount - totalShares ? 1 : 0));
        }
    }

    private List<Integer> findCycle() {
        var finished = new HashSet<Integer>();
        var path = new ArrayList<Integer>();
        var active = new HashMap<Integer, Integer>();
        var stack = new ArrayDeque<Frame>();
        for (int start = 0; start < ids.size(); start++) {
            if (finished.contains(start)) continue;
            push(start, stack, path, active);
            while (!stack.isEmpty()) {
                var frame = stack.peek();
                if (frame.targets().hasNext()) {
                    int next = frame.targets().next();
                    Integer offset = active.get(next);
                    if (offset != null) return List.copyOf(path.subList(offset, path.size()));
                    if (!finished.contains(next)) push(next, stack, path, active);
                } else {
                    finished.add(frame.member());
                    active.remove(frame.member());
                    path.removeLast();
                    stack.pop();
                }
            }
        }
        return List.of();
    }

    private void push(int member, Deque<Frame> stack, List<Integer> path, Map<Integer, Integer> active) {
        active.put(member, path.size());
        path.add(member);
        stack.push(new Frame(member, debts.get(member).entrySet().stream().filter(entry -> entry.getValue().signum() > 0).map(Map.Entry::getKey).iterator()));
    }

    private void addDebt(int from, int to, BigInteger amount) {
        if (from == to || amount.signum() == 0) return;
        var next = debts.get(from).getOrDefault(to, BigInteger.ZERO).add(amount);
        if (next.signum() == 0) {
            debts.get(from).remove(to);
            debts.get(to).remove(from);
        } else {
            debts.get(from).put(to, next);
            debts.get(to).put(from, next.negate());
        }
    }

    private int member(String id) {
        Integer index = positions.get(id);
        check(index != null);
        return index;
    }

    private static long money(JsonNode value) {
        check(value.isIntegralNumber() && value.canConvertToLong());
        return addWon(value.longValue(), 0);
    }

    private static long addWon(long a, long b) {
        long value = a + b;
        check(value >= 0 && value <= MAX_WON);
        return value;
    }

    private static long safe(BigInteger value) {
        check(value.abs().compareTo(BigInteger.valueOf(MAX_WON)) <= 0);
        return value.longValue();
    }

    private static void check(boolean valid) {
        if (!valid) throw new IllegalArgumentException("지출과 송금 기록을 확인해 주세요.");
    }
}
