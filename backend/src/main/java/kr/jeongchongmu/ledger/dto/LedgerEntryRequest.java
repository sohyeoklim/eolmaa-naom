package kr.jeongchongmu.ledger.dto;

import tools.jackson.databind.JsonNode;

public record LedgerEntryRequest(String id, Long expectedRevision, String kind, JsonNode amount,
                                 String category, String date, String title, String memo) {}
