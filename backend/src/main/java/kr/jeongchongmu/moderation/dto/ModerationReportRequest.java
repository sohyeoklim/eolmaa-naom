package kr.jeongchongmu.moderation.dto;

import java.util.*;

public record ModerationReportRequest(String groupId,String memberId,String expenseId,String reason,String detail,String requestId) {}
