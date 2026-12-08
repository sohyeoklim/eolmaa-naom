package kr.jeongchongmu.friend.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class FriendEmailVerificationRequired extends ResponseStatusException {
    public FriendEmailVerificationRequired() {
        super(HttpStatus.FORBIDDEN,"친구 요청을 보내거나 받으려면 이메일 인증을 완료해 주세요.");
    }
}
