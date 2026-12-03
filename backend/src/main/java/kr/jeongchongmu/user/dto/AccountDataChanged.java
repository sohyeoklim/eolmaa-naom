package kr.jeongchongmu.user.dto;

/** Published inside the account write transaction; consumers run only after commit. */
public record AccountDataChanged(String userId) {}
