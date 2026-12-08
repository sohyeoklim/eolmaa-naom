package kr.jeongchongmu.notification.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class NotificationPush {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final boolean enabled;
    private final String accessToken;
    private HttpClient http;

    private record Delivery(String id, String token, String title, int attempts, String ticket, LocalDateTime createdAt, String session,String kind,String eventId,String body) {}

    public NotificationPush(JdbcTemplate jdbc, ObjectMapper mapper,
                            @Value("${JEONGCHONGMU_PUSH_ENABLED:false}") boolean enabled,
                            @Value("${JEONGCHONGMU_EXPO_PUSH_ACCESS_TOKEN:}") String accessToken) {
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.enabled = enabled;
        this.accessToken = accessToken;
    }

    public boolean enabled() { return enabled; }

    public boolean registered(String session) {
        return enabled && !jdbc.queryForList("SELECT token FROM notification_device WHERE session_hash=? LIMIT 1", String.class, session).isEmpty();
    }

    @Transactional
    public void configure(String session, boolean allow, String token) {
        if (!allow) {
            jdbc.update("DELETE FROM notification_device WHERE session_hash=?", session);
            return;
        }
        if (!enabled) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "기기 알림을 아직 사용할 수 없어요.");
        if (token == null || !token.matches("(?:ExpoPushToken|ExponentPushToken)\\[[A-Za-z0-9_-]{1,200}\\]"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "기기 알림 등록 정보를 확인해 주세요.");
        var existing = jdbc.queryForList("SELECT session_hash FROM notification_device WHERE token=? FOR UPDATE", String.class, token);
        if (!existing.isEmpty() && !existing.getFirst().equals(session)) jdbc.update("DELETE FROM notification_device WHERE token=?", token);
        jdbc.update("DELETE FROM notification_device WHERE session_hash=? AND token<>?", session, token);
        jdbc.update("INSERT INTO notification_device(token,session_hash) VALUES (?,?) ON DUPLICATE KEY UPDATE token=token", token, session);
    }

    public void enqueue(String id, String user, LocalDateTime now) {
        if (!enabled) return;
        jdbc.update("""
            INSERT INTO notification_push(notification_id,token,next_at)
            SELECT ?,d.token,? FROM notification_device d JOIN auth_session s ON s.token_hash=d.session_hash
            WHERE s.user_id=? AND s.expires_at>?
            """, id, now, user, now);
    }

    @Scheduled(fixedDelayString = "${jeongchongmu.push-interval-ms:30000}")
    public void dispatch() {
        if (!enabled) return;
        var now = ServiceValues.now();
        jdbc.update("DELETE FROM notification_device WHERE session_hash IN (SELECT token_hash FROM auth_session WHERE expires_at<=?)", now);
        var due = jdbc.query("""
            SELECT p.notification_id,p.token,n.title,p.attempts,p.ticket,n.created_at,d.session_hash,n.kind,n.event_id,n.body
            FROM notification_push p JOIN account_notification n ON n.id=p.notification_id
            JOIN notification_device d ON d.token=p.token JOIN auth_session s ON s.token_hash=d.session_hash AND s.user_id=n.user_id
            WHERE p.next_at<=? AND s.expires_at>? ORDER BY p.next_at,n.sequence_id LIMIT 20
            """, (rs, row) -> new Delivery(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getString(5),
            rs.getTimestamp(6).toLocalDateTime(), rs.getString(7),rs.getString(8),rs.getString(9),rs.getString(10)), now, now);
        for (var delivery : due) {
            if (Thread.currentThread().isInterrupted()) return;
            var started = ServiceValues.now();
            int claimed = jdbc.update("""
                UPDATE notification_push SET attempts=attempts+1,next_at=?
                WHERE notification_id=? AND token=? AND next_at<=? AND attempts=?
                """, started.plusMinutes(2), delivery.id(), delivery.token(), started, delivery.attempts());
            if (claimed == 1) deliver(delivery, started);
        }
    }

    private void deliver(Delivery delivery, LocalDateTime now) {
        try {
            if(expiredLedgerGoal(delivery.kind(),delivery.eventId(),now)){remove(delivery);return;}
            if (delivery.createdAt().plusHours(24).isBefore(now) || delivery.attempts() >= 6) { remove(delivery); return; }
            if (delivery.ticket() != null) {
                var receipt = request("getReceipts", Map.of("ids", List.of(delivery.ticket()))).path("data").path(delivery.ticket());
                if (receipt.isMissingNode()) { retry(delivery, now); return; }
                complete(delivery, receipt);
                return;
            }
            var response = request("send", Map.of("to", delivery.token(), "title", delivery.title(),
                "body", delivery.kind().equals("ledger_goal_reminder")?delivery.body():"얼마 나옴에서 내역을 확인해 주세요.", "channelId", "settlement", "ttl", 86400,
                "data", Map.of("notificationId", delivery.id(),"kind",delivery.kind(),"eventId",delivery.eventId()==null?"":delivery.eventId()))).path("data");
            if (response.path("status").asText().equals("ok") && !response.path("id").asText().isBlank()) {
                jdbc.update("UPDATE notification_push SET ticket=?,attempts=0,next_at=? WHERE notification_id=? AND token=?",
                    response.path("id").asText(), now.plusMinutes(15), delivery.id(), delivery.token());
            } else if (response.path("details").path("error").asText().equals("MessageRateExceeded") || response.isMissingNode()) retry(delivery, now);
            else complete(delivery, response);
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
        } catch (IOException | UncheckedIOException error) {
            retry(delivery, now);
        }
    }

    static boolean expiredLedgerGoal(String kind,String eventId,LocalDateTime utcNow) {
        boolean reminder="ledger_goal_reminder".equals(kind),threshold="ledger_goal_threshold".equals(kind);
        if(!reminder&&!threshold)return false;
        if(eventId==null||!eventId.matches("ledger:\\d{4}-(0[1-9]|1[0-2])"))return true;
        String currentMonth="ledger:"+YearMonth.from(utcNow.atOffset(ZoneOffset.UTC).atZoneSameInstant(ZoneId.of("Asia/Seoul")));
        return reminder?eventId.compareTo(currentMonth)<=0:!eventId.equals(currentMonth);
    }

    private JsonNode request(String endpoint, Object payload) throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(URI.create("https://exp.host/--/api/v2/push/" + endpoint))
            .timeout(Duration.ofSeconds(8)).header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(payload)));
        if (!accessToken.isBlank()) request.header("Authorization", "Bearer " + accessToken);
        if (http == null) http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 429 || response.statusCode() >= 500) throw new IOException("Temporary push delivery failure");
        if (response.statusCode() >= 400) {
            var error = mapper.createObjectNode();
            error.putObject("data").put("status", "error");
            return error;
        }
        try { return mapper.readTree(response.body()); }
        catch (tools.jackson.core.JacksonException error) { throw new IOException("Invalid push response", error); }
    }

    private void retry(Delivery delivery, LocalDateTime now) {
        jdbc.update("UPDATE notification_push SET next_at=? WHERE notification_id=? AND token=?",
            now.plusMinutes(1L << Math.min(delivery.attempts(), 4)), delivery.id(), delivery.token());
    }

    private void complete(Delivery delivery, JsonNode response) {
        if (response.path("details").path("error").asText().equals("DeviceNotRegistered"))
            jdbc.update("DELETE FROM notification_device WHERE token=? AND session_hash=?", delivery.token(), delivery.session());
        else remove(delivery);
    }

    private void remove(Delivery delivery) {
        jdbc.update("DELETE FROM notification_push WHERE notification_id=? AND token=?", delivery.id(), delivery.token());
    }
}
