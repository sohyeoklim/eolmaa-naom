package kr.jeongchongmu.user.dto;

// nickname is accepted for older clients but cannot override fullName.
public record ProfileRequest(String fullName, String nickname, String birthDate, String gender) {}
