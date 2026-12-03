package kr.jeongchongmu.auth.dto;

public record EmailCodeRequest(String challengeId,String code) {}
