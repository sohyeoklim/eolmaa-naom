package kr.jeongchongmu.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** 지출 항목별 참여자의 확정 부담액과 면제 여부를 관리한다. */
@Entity
@Table(name = "`expense_share`")
public class ExpenseShare {
    @Id
    @Column(name = "id", nullable = false, columnDefinition = "char(36)")
    private String id;

    @Column(name = "event_id", nullable = false, columnDefinition = "char(36)")
    private String eventId;

    @Column(name = "expense_item_id", nullable = false, columnDefinition = "char(36)")
    private String expenseItemId;

    @Column(name = "participant_id", nullable = false, columnDefinition = "char(36)")
    private String participantId;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "amount", nullable = false)
    private Long amount;

    protected ExpenseShare() {}

    public ExpenseShare(String id) { this.id = id; }

    public String getId() { return id; }

    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }

    public String getExpenseItemId() { return expenseItemId; }
    public void setExpenseItemId(String expenseItemId) { this.expenseItemId = expenseItemId; }

    public String getParticipantId() { return participantId; }
    public void setParticipantId(String participantId) { this.participantId = participantId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getAmount() { return amount; }
    public void setAmount(Long amount) { this.amount = amount; }

}

