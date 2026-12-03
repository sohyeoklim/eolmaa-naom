package kr.jeongchongmu.auth.dto;

public record PasswordResetRequest(String resetToken,String password,String passwordConfirmation) {}
