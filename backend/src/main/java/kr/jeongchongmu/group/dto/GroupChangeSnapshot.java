package kr.jeongchongmu.group.dto;

/** ownerUserId is internal routing information and is never sent in SSE payloads. */
public record GroupChangeSnapshot(String groupId, String ownerUserId, String version) {}
