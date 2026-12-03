package kr.jeongchongmu.auth.dto;

public record EmailChallenge(String id,String emailHash,String userId,String purpose,String codeHash) {}
