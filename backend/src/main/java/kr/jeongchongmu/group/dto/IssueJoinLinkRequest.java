package kr.jeongchongmu.group.dto;

import java.util.List;

public record IssueJoinLinkRequest(String eventId, String ownerMemberId, List<String> memberIds) {}
