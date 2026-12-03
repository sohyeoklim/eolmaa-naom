package kr.jeongchongmu.user.service;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.dto.RegisterRequest;
import kr.jeongchongmu.auth.service.AuthRegistrationService;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.security.ServiceAccess;
import kr.jeongchongmu.legal.service.LegalService;
import kr.jeongchongmu.user.dto.ProfileRequest;
import kr.jeongchongmu.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.ObjectMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RealNameProfileTest {
    final AuthService auth = mock(AuthService.class);
    final LegalService legal = mock(LegalService.class);
    final UserProfileService profiles = new UserProfileService(mock(JdbcTemplate.class), mock(UserRepository.class), mock(ServiceAccess.class), auth, legal);

    @Test void registrationAcceptsNoNicknameAndChecksTheDisplayedRealName() {
        var request = new ObjectMapper().readValue("{\"email\":\"name@example.test\",\"password\":\"password123\",\"fullName\":\"홍길동\",\"consents\":[],\"ageConfirmed\":true}", RegisterRequest.class);
        assertNull(request.nickname());
        when(auth.register(request.email(), request.password(), "홍길동", null, null, null)).thenReturn(Map.of("user", Map.of("id", "member")));
        new AuthRegistrationService(auth, legal).register(request);
        verify(legal).validatePublicName("홍길동");
        verify(legal).accept("member", List.of());
    }

    @Test void changingTheRealNameChecksItAndSavesWithoutNickname() {
        when(auth.me("token")).thenReturn(Map.of("id", "member", "fullName", "홍길동", "nickname", "홍길동"));
        profiles.update("token", new ProfileRequest("김민수", null, null, null));
        verify(legal).validatePublicName("김민수");
        verify(auth).updateProfile("token", "김민수", null, null, null);
    }

    @Test void nicknameFromAnOlderClientIsNotUsedAsThePublicName() {
        when(auth.me("token")).thenReturn(Map.of("id", "member", "fullName", "홍길동", "nickname", "홍길동"));
        profiles.update("token", new ProfileRequest(null, "옛 별명", null, null));
        verify(legal, never()).validatePublicName(any());
    }
}
