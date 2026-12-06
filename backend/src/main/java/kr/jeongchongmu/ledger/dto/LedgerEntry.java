package kr.jeongchongmu.ledger.dto;

public record LedgerEntry(String id, long revision, String kind, long amount, String category,
                          String date, String title, String memo) {}
