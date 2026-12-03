package kr.jeongchongmu.user.dto;

import tools.jackson.databind.JsonNode;

public record AccountDataSaveRequest(Long expectedRevision, JsonNode data) {}
