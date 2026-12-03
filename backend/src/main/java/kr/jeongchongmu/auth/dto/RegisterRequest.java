package kr.jeongchongmu.auth.dto;

import java.util.List;
import kr.jeongchongmu.legal.dto.ConsentDecision;

// nickname is accepted for older clients but ignored; fullName is the display name.
public record RegisterRequest(String email, String password, String fullName, String nickname, String birthDate, String gender, List<ConsentDecision> consents, Boolean ageConfirmed) {}
