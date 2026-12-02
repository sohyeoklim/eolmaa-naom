package kr.jeongchongmu.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** 친구 그룹과 해당 그룹에 속한 친구의 관계를 관리한다. */
@Entity
@Table(name = "`friend_group_member`")
public class FriendGroupMember {
    @Id
    @Column(name = "id", nullable = false, columnDefinition = "char(36)")
    private String id;

    @Column(name = "owner_user_id", nullable = false, columnDefinition = "char(36)")
    private String ownerUserId;

    @Column(name = "group_id", nullable = false, columnDefinition = "char(36)")
    private String groupId;

    @Column(name = "friend_id", nullable = false, columnDefinition = "char(36)")
    private String friendId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected FriendGroupMember() {}

    public FriendGroupMember(String id) { this.id = id; }

    public String getId() { return id; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getGroupId() { return groupId; }
    public void setGroupId(String groupId) { this.groupId = groupId; }

    public String getFriendId() { return friendId; }
    public void setFriendId(String friendId) { this.friendId = friendId; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}

