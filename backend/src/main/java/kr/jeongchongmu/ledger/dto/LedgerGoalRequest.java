package kr.jeongchongmu.ledger.dto;

import tools.jackson.databind.JsonNode;

public record LedgerGoalRequest(JsonNode amount,Long expectedRevision,Boolean thresholdEnabled,Boolean reminderEnabled,Long settingsRevision) {}
