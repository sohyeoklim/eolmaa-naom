package kr.jeongchongmu.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** 사용자가 확인한 모임 내 송금과 확인 취소 이력을 관리한다. */
@Entity
@Table(name = "`transfer`")
public class Transfer {
    @Id
    @Column(name = "id", nullable = false, columnDefinition = "char(36)")
    private String id;

    @Column(name = "event_id", nullable = false, columnDefinition = "char(36)")
    private String eventId;

    @Column(name = "from_participant_id", nullable = false, columnDefinition = "char(36)")
    private String fromParticipantId;

    @Column(name = "to_participant_id", nullable = false, columnDefinition = "char(36)")
    private String toParticipantId;

    @Column(name = "amount", nullable = false)
    private Long amount;

    @Column(name = "confirmed_at", nullable = false)
    private LocalDateTime confirmedAt;

    @Column(name = "voided_at", nullable = true)
    private LocalDateTime voidedAt;

    protected Transfer() {}

    public Transfer(String id) { this.id = id; }

    public String getId() { return id; }

    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }

    public String getFromParticipantId() { return fromParticipantId; }
    public void setFromParticipantId(String fromParticipantId) { this.fromParticipantId = fromParticipantId; }

    public String getToParticipantId() { return toParticipantId; }
    public void setToParticipantId(String toParticipantId) { this.toParticipantId = toParticipantId; }

    public Long getAmount() { return amount; }
    public void setAmount(Long amount) { this.amount = amount; }

    public LocalDateTime getConfirmedAt() { return confirmedAt; }
    public void setConfirmedAt(LocalDateTime confirmedAt) { this.confirmedAt = confirmedAt; }

    public LocalDateTime getVoidedAt() { return voidedAt; }
    public void setVoidedAt(LocalDateTime voidedAt) { this.voidedAt = voidedAt; }

}

