package kr.jeongchongmu.group.dto;

public record GroupInviteRequest(String eventId,String ownerMemberId,String memberId,String recipientId) {}
