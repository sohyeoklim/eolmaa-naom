package kr.jeongchongmu.notification.service;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import kr.jeongchongmu.global.util.ServiceValues;
import kr.jeongchongmu.group.service.SharedGroupService;
import kr.jeongchongmu.settlement.dto.SettlementTransfer;
import kr.jeongchongmu.settlement.service.SettlementCalculation;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class GroupNotifications {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final NotificationPush push;

    private record Participant(String userId, String memberId, String eventId) {}
    private record Reminder(String ownerId, String eventId, String groupId, int stage) {}
    private record ReminderMember(String memberId, LocalDateTime joinedAt) {}

    public GroupNotifications(JdbcTemplate jdbc, ObjectMapper mapper, NotificationPush push) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.push = push;
    }

    private static String sharedId(String groupId) { return "shared:" + groupId; }

    public void disconnectRequested(String owner,String memberId,JsonNode event) {
        add(owner,"disconnect_requested","회원 연결 해제 요청",personName(event,memberId)+"님이 "+groupName(event)+" 모임의 연결 해제를 요청했어요. 멤버 관리에서 승인하거나 거절해 주세요.",event.path("id").asText(),false);
    }
    public void disconnectResolved(String user,String groupId,JsonNode event,boolean approved) {
        add(user,"disconnect_resolved",approved?"회원 연결 해제 승인":"회원 연결 해제 요청 거절",
            groupName(event)+(approved?" 모임의 회원 연결이 해제됐어요. 기존 지출·부담액·정산 기록은 유지돼요.":" 모임의 연결 해제 요청이 거절됐어요. 현재 연결은 유지돼요."),approved?null:sharedId(groupId),false);
    }

    public void ownerTransferred(String groupId, String owner, JsonNode event) {
        add(owner, "owner_transferred", "총무 권한 인계", groupName(event) + " 모임의 새 총무로 지정됐어요. 지출과 정산 내역을 확인해 주세요.", event.path("id").asText(), true);
        if (!event.path("closed").asBoolean() || event.path("settlementFinalized").asBoolean()) return;
        var due = closedAt(event, ServiceValues.now()).plusDays(3);
        schedule(owner, owner, event.path("id").asText(), null, due);
        for (String member : jdbc.queryForList("SELECT user_id FROM shared_group_member WHERE group_id=?", String.class, groupId))
            schedule(member, owner, event.path("id").asText(), groupId, due);
    }

    public void invite(String recipient, JsonNode event) {
        add(recipient, "invitation", "모임 초대", groupName(event) + " 모임에 초대받았어요.", null, true);
    }

    public void joined(String groupId, String owner, String member, String memberId, JsonNode event) {
        add(owner, "member_joined", "멤버 합류", personName(event, memberId) + "님이 " + groupName(event) + " 모임에 합류했어요.", event.path("id").asText(), false);
        if (event.path("settlementFinalized").asBoolean()) return;
        boolean closed = event.path("closed").asBoolean();
        if (closed) schedule(member, owner, event.path("id").asText(), groupId, ServiceValues.now().plusDays(3));
        if (!closed && !event.path("interimSettlementRequested").asBoolean()) return;
        var transfers = calculate(event);
        if (transfers == null) return;
        request(new Participant(member, memberId, sharedId(groupId)), event, outgoing(transfers).get(memberId), closed);
    }

    public void accountChanged(String owner, JsonNode before, JsonNode event) {
        if (before == null || before.equals(event)) return;
        String eventId = event.path("id").asText();
        boolean closed = event.path("closed").asBoolean();
        boolean ended = closed && !before.path("closed").asBoolean();
        boolean finalized = event.path("settlementFinalized").asBoolean() && !before.path("settlementFinalized").asBoolean();
        boolean requested = !closed && event.path("interimSettlementRequested").asBoolean() && !before.path("interimSettlementRequested").asBoolean();
        boolean paymentsChanged = !event.path("payments").equals(before.path("payments"));
        boolean amountsChanged = !closed && before.path("interimSettlementRequested").asBoolean()
            && !event.path("expenses").equals(before.path("expenses"));
        if (!(ended || finalized || requested || paymentsChanged || amountsChanged)) return;

        var groups = jdbc.queryForList("SELECT id FROM shared_group WHERE owner_user_id=? AND event_id=?", String.class, owner, eventId);
        String groupId = groups.isEmpty() ? null : groups.getFirst();
        var participants = groupId == null ? List.<Participant>of() : jdbc.query(
            "SELECT user_id, member_id FROM shared_group_member WHERE group_id=? ORDER BY user_id",
            (rs, row) -> new Participant(rs.getString(1), rs.getString(2), sharedId(groupId)), groupId);

        if (finalized) {
            jdbc.update("UPDATE settlement_reminder SET next_at=NULL WHERE owner_user_id=? AND event_id=?", owner, eventId);
            complete(owner, eventId, event);
            for (var participant : participants) complete(participant.userId(), participant.eventId(), event);
            return;
        }

        var afterTransfers = calculate(event);
        if (afterTransfers == null) return;
        var current = outgoing(afterTransfers);
        if (ended || requested) {
            var due = ServiceValues.now().plusDays(3);
            if (ended) schedule(owner, owner, eventId, null, due);
            for (var participant : participants) {
                if (ended) schedule(participant.userId(), owner, eventId, groupId, due);
                request(participant, event, current.get(participant.memberId()), closed);
            }
        }

        var beforeTransfers = paymentsChanged || amountsChanged ? calculate(before) : null;
        if (closed && afterTransfers.isEmpty() && (ended || (beforeTransfers != null && !beforeTransfers.isEmpty())))
            add(owner, "ready_to_finalize", "모든 입금 확인 완료", groupName(event) + " 모임 상세에서 정산 완료를 눌러 기록을 확정할 수 있어요.", eventId, false);

        if (paymentsChanged) payments(event, before, participants, current);
        if (amountsChanged && beforeTransfers != null) {
            var old = outgoing(beforeTransfers);
            for (var participant : participants) {
                var previous = old.getOrDefault(participant.memberId(), List.of());
                var next = current.getOrDefault(participant.memberId(), List.of());
                if (previous.equals(next)) continue;
                String message = next.isEmpty() ? "보낼 돈이 없어졌어요." : "보낼 금액 또는 받는 사람이 바뀌었어요. 남은 송금 " + won(total(next)) + ".";
                add(participant.userId(), "interim_changed", "중간정산 변경", groupName(event) + " · " + message, participant.eventId(), false);
            }
        }
    }

    private void payments(JsonNode event, JsonNode before, List<Participant> participants,
                          Map<String, List<SettlementTransfer>> outgoing) {
        var previous = new HashMap<String, JsonNode>();
        for (var payment : before.path("payments")) previous.put(payment.path("id").asText(), payment);
        var recipients = participants.stream().collect(Collectors.toMap(Participant::memberId, value -> value));
        for (var payment : event.path("payments")) {
            String memberId = payment.path("from").asText();
            var participant = recipients.get(memberId);
            if (participant == null) continue;
            var old = previous.get(payment.path("id").asText());
            boolean voided = payment.path("voided").asBoolean();
            if (old == null && !voided) {
                String message = "입금 " + won(payment.path("amount").asLong()) + "을 확인했어요.";
                if (event.path("closed").asBoolean() && !outgoing.containsKey(memberId)) message += " 내 송금이 모두 확인됐어요.";
                add(participant.userId(), "payment_confirmed", "입금 확인", groupName(event) + " · " + message, participant.eventId(), true);
            } else if (old != null && !old.path("voided").asBoolean() && voided) {
                add(participant.userId(), "payment_voided", "입금 확인 취소", groupName(event) + " · 입금 " + won(payment.path("amount").asLong()) +
                    " 확인이 취소됐어요. 정산 내역을 확인해 주세요.", participant.eventId(), true);
            }
        }
    }

    private void complete(String userId, String eventId, JsonNode event) {
        add(userId, "settlement_finalized", "모임 정산 완료", groupName(event) + " 모임의 정산을 확정했어요.", eventId, false);
    }

    private void request(Participant participant, JsonNode event, List<SettlementTransfer> transfers, boolean closed) {
        if (transfers == null || transfers.isEmpty()) return;
        add(participant.userId(), closed ? "final_requested" : "interim_requested", closed ? "최종 정산 요청" : "중간정산 요청",
            groupName(event) + " · 보낼 금액 " + won(total(transfers)) + "을 확인해 주세요.", participant.eventId(), closed);
    }

    private void schedule(String userId, String owner, String eventId, String groupId, LocalDateTime at) {
        jdbc.update("""
            INSERT INTO settlement_reminder(user_id,owner_user_id,event_id,group_id,stage,next_at) VALUES (?,?,?,?,0,?)
            ON DUPLICATE KEY UPDATE stage=stage
            """, userId, owner, eventId, groupId, at);
    }

    public void prepareOwnerReminders(String owner, JsonNode document) {
        var now = ServiceValues.now();
        for (var event : document.path("events")) {
            if (!event.path("closed").asBoolean() || event.path("settlementFinalized").asBoolean()) continue;
            String id = event.path("id").asText();
            if (!id.isBlank() && id.length() <= 128)
                schedule(owner, owner, id, null, closedAt(event, now).plusDays(3));
        }
    }

    @Scheduled(fixedDelayString = "${jeongchongmu.reminder-interval-ms:300000}")
    @Transactional
    public void sendDueReminders() {
        var now = ServiceValues.now();
        var users = jdbc.queryForList("SELECT DISTINCT user_id FROM settlement_reminder WHERE next_at<=? ORDER BY user_id LIMIT 50", String.class, now);
        for (String userId : users) sendDueReminders(userId, now);
    }

    private void sendDueReminders(String user, LocalDateTime now) {
        var due = jdbc.query("""
            SELECT owner_user_id,event_id,group_id,stage FROM settlement_reminder WHERE user_id=? AND next_at<=?
            ORDER BY owner_user_id,event_id FOR UPDATE
            """, (rs, row) -> new Reminder(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4)), user, now);
        var pending = new LinkedHashMap<String, String>();
        var documents = new HashMap<String, JsonNode>();
        for (var row : due) {
            var document = documents.computeIfAbsent(row.ownerId(), owner -> jdbc.query(
                "SELECT payload FROM account_data WHERE user_id=? ORDER BY revision DESC LIMIT 1",
                (rs, index) -> mapper.readTree(rs.getString(1)), owner).stream().findFirst().orElse(mapper.createObjectNode()));
            JsonNode event;
            try { event = SharedGroupService.event(document, row.eventId()); }
            catch (org.springframework.web.server.ResponseStatusException missing) { advance(user, row, 2, null); continue; }
            if (!event.path("closed").asBoolean()) {
                jdbc.update("DELETE FROM settlement_reminder WHERE user_id=? AND owner_user_id=? AND event_id=?", user, row.ownerId(), row.eventId());
                continue;
            }
            if (event.path("settlementFinalized").asBoolean()) { advance(user, row, 2, null); continue; }
            var target = reminderMember(user, row, event);
            if (target == null) { advance(user, row, 2, null); continue; }
            var closed = closedAt(event, now.minusDays(row.stage() == 0 ? 3 : 7));
            if (target.joinedAt() != null && target.joinedAt().isAfter(closed)) closed = target.joinedAt();
            var scheduled = closed.plusDays(row.stage() == 0 ? 3 : 7);
            if (scheduled.isAfter(now)) { advance(user, row, row.stage(), scheduled); continue; }
            var transfers = calculate(event);
            if (transfers != null && transfers.stream().anyMatch(transfer -> transfer.from().equals(target.memberId())))
                pending.put(row.groupId() == null ? row.eventId() : sharedId(row.groupId()), groupName(event));
            var lastReminder = closed.plusDays(7);
            if (row.stage() == 0 && lastReminder.isAfter(now)) advance(user, row, 1, lastReminder);
            else advance(user, row, 2, null);
        }
        if (pending.size() == 1) {
            var group = pending.entrySet().iterator().next();
            add(user, "settlement_reminder", "미정산 알림", group.getValue() + " 모임에 아직 보낼 돈이 있어요.", group.getKey(), true);
        } else if (!pending.isEmpty()) {
            add(user, "settlement_reminder", "미정산 알림", "아직 보낼 돈이 있는 모임 " + pending.size() + "건을 확인해 주세요.", null, true);
        }
    }

    private ReminderMember reminderMember(String user, Reminder row, JsonNode event) {
        if (row.groupId() != null) return jdbc.query("SELECT member_id,joined_at FROM shared_group_member WHERE group_id=? AND user_id=?",
            (rs, index) -> new ReminderMember(rs.getString(1), rs.getTimestamp(2).toLocalDateTime()), row.groupId(), user).stream().findFirst().orElse(null);
        if (!row.ownerId().equals(user)) return null;
        var seats = jdbc.queryForList("SELECT owner_member_id FROM shared_group WHERE owner_user_id=? AND event_id=?", String.class, user, row.eventId());
        if (!seats.isEmpty()) return new ReminderMember(seats.getFirst(), null);
        for (var person : event.path("people")) {
            String id = person.path("id").asText();
            if (id.equals("self:" + user) || person.path("userId").asText().equals(user)) return new ReminderMember(id, null);
        }
        var spending = event.path("spendingMember");
        return spending.path("userId").asText().equals(user) ? new ReminderMember(spending.path("memberId").asText(), null) : null;
    }

    private void advance(String user, Reminder row, int stage, LocalDateTime at) {
        jdbc.update("UPDATE settlement_reminder SET stage=?,next_at=? WHERE user_id=? AND owner_user_id=? AND event_id=?", stage, at, user, row.ownerId(), row.eventId());
    }

    private static LocalDateTime closedAt(JsonNode event, LocalDateTime fallback) {
        var revisions = event.path("revisions");
        if (revisions.isEmpty()) return fallback;
        try {
            var time = LocalDateTime.ofInstant(Instant.parse(revisions.path(revisions.size() - 1).path("at").asText()), ZoneOffset.UTC);
            return time.getYear() >= 2000 && !time.isAfter(ServiceValues.now()) ? time : fallback;
        }
        catch (DateTimeException error) { return fallback; }
    }

    public Map<String, Object> list(String user) {
        String sql = "SELECT id,kind,title,body,event_id,created_at,read_at FROM account_notification WHERE user_id=? ORDER BY created_at DESC,sequence_id DESC LIMIT 100";
        return Map.of("items", jdbc.query(sql, (rs, row) -> notification(rs), user),
            "unread", jdbc.queryForObject("SELECT COUNT(*) FROM account_notification WHERE user_id=? AND read_at IS NULL", Long.class, user),
            "pushAvailable", push.enabled());
    }

    private Map<String, Object> notification(ResultSet rs) throws SQLException {
        var value = new LinkedHashMap<String, Object>();
        for (String key : List.of("id", "kind", "title", "body")) value.put(key, rs.getString(key));
        value.put("eventId", rs.getString("event_id"));
        value.put("createdAt", rs.getTimestamp("created_at").toLocalDateTime().atOffset(ZoneOffset.UTC).toString());
        value.put("read", rs.getTimestamp("read_at") != null);
        return value;
    }

    public void markRead(String user, String id) {
        if (id == null) jdbc.update("UPDATE account_notification SET read_at=? WHERE user_id=? AND read_at IS NULL", ServiceValues.now(), user);
        else jdbc.update("UPDATE account_notification SET read_at=? WHERE user_id=? AND id=? AND read_at IS NULL", ServiceValues.now(), user, id);
    }

    private void add(String user, String kind, String title, String body, String eventId, boolean pushEnabled) {
        if (jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL FOR UPDATE", String.class, user).isEmpty()) return;
        if (!NotificationSettings.allowed(jdbc,user,kind)) return;
        String id = UUID.randomUUID().toString();
        var now = ServiceValues.now();
        jdbc.update("INSERT INTO account_notification(id,user_id,kind,title,body,event_id,created_at) VALUES (?,?,?,?,?,?,?)",
            id, user, kind, title, shorten(body, 320), eventId, now);
        if (pushEnabled) push.enqueue(id, user, now);
    }

    private static Map<String, List<SettlementTransfer>> outgoing(List<SettlementTransfer> transfers) {
        return transfers.stream().collect(Collectors.groupingBy(SettlementTransfer::from));
    }

    private static List<SettlementTransfer> calculate(JsonNode event) {
        try { return SettlementCalculation.transfers(event); }
        catch (IllegalArgumentException error) { return null; }
    }

    private static java.math.BigInteger total(List<SettlementTransfer> transfers) {
        return transfers.stream().map(value -> java.math.BigInteger.valueOf(value.amount())).reduce(java.math.BigInteger.ZERO, java.math.BigInteger::add);
    }

    private static String won(Number amount) { return String.format(Locale.US, "%,d원", amount); }
    private static String groupName(JsonNode event) { return shorten(event.path("name").asText("모임"), 100); }
    private static String personName(JsonNode event, String id) {
        for (var person : event.path("people")) if (id.equals(person.path("id").asText())) return shorten(person.path("name").asText("멤버"), 50);
        return "멤버";
    }

    private static String shorten(String text, int length) {
        return text.substring(0, text.offsetByCodePoints(0, Math.min(length, text.codePointCount(0, text.length()))));
    }
}
