package kr.jeongchongmu.auth.service;

import java.util.Map;
import kr.jeongchongmu.auth.repository.AuthRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthValidationTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final AuthService auth = new AuthService(new AuthRepository(jdbc));

    @Test void rejectsWeakPasswordsBeforeCreatingAnAccount() {
        for (String password : new String[]{"", "abc1234", "abcdefgh", "12345678", "!!!!1234"}) {
            var error = assertThrows(ResponseStatusException.class,
                () -> auth.register("test@example.com", password, "홍길동", "테스터", null, null));
            assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        }
        verifyNoInteractions(jdbc);
    }

    @Test void rejectsUnknownGenderBeforeCreatingAnAccount() {
        var error = assertThrows(ResponseStatusException.class,
            () -> auth.register("test@example.com", "abcd1234", "홍길동", "테스터", null, "invalid"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verifyNoInteractions(jdbc);
    }

    @Test void allowsStrongPasswordsWithOptionalGender() {
        when(jdbc.queryForMap(anyString(), anyString())).thenReturn(Map.of("nickname", "테스터"));
        for (String password : new String[]{"abcd1234", "abc!1234", "가나다라마바사1"}) {
            assertNotNull(auth.register("test@example.com", password, "홍길동", "테스터", null, null).get("accessToken"));
        }
        for (String gender : new String[]{"female", "male", "other", ""}) {
            assertNotNull(auth.register("test@example.com", "abcd1234", "홍길동", "테스터", null, gender).get("accessToken"));
        }
    }

    @Test void fullNameIsRequiredBeforeAnyDatabaseWrite() {
        for(String invalid:new String[]{null,"","   ","가".repeat(51)}) {
            assertThrows(ResponseStatusException.class,()->auth.register("test@example.com","abcd1234",invalid,"총무별명",null,null));
        }
        verifyNoInteractions(jdbc);
    }

    @Test void registrationWithoutNicknameUsesFullNameForDisplay() {
        when(jdbc.queryForMap(anyString(),anyString())).thenReturn(Map.of("fullName","홍길동","nickname","홍길동"));
        auth.register("test@example.com","abcd1234"," 홍길동 ",null,null,null);
        verify(jdbc).update(eq("INSERT INTO `user`(id,full_name,nickname,birth_date,birth_year,gender,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)"),
            anyString(),eq("홍길동"),eq("홍길동"),isNull(),isNull(),isNull(),any(java.time.LocalDateTime.class),any(java.time.LocalDateTime.class));
    }

    @Test void oldClientsCannotChooseASeparateDisplayName() {
        when(jdbc.queryForMap(anyString(),anyString())).thenReturn(Map.of("fullName","홍길동","nickname","홍길동"));
        auth.register("test@example.com","abcd1234","홍길동","옛 별명",null,null);
        verify(jdbc).update(eq("INSERT INTO `user`(id,full_name,nickname,birth_date,birth_year,gender,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)"),
            anyString(),eq("홍길동"),eq("홍길동"),isNull(),isNull(),isNull(),any(java.time.LocalDateTime.class),any(java.time.LocalDateTime.class));
    }

    @Test void oldProfileRequestsPreserveFullNameAndLegacyAccountsCanAddOne() {
        when(jdbc.queryForList(anyString(),anyString(),any(java.time.LocalDateTime.class))).thenReturn(java.util.List.of(Map.of("id","user","fullName","홍길동","nickname","별명")));
        auth.updateProfile("Bearer "+"x".repeat(43),null,"새 별명",null,null);
        verify(jdbc).update(eq("UPDATE `user` SET full_name=?, nickname=?, birth_date=?, birth_year=?, gender=?, updated_at=? WHERE id=? AND deleted_at IS NULL"),
            eq("홍길동"),eq("홍길동"),isNull(),isNull(),isNull(),any(java.time.LocalDateTime.class),eq("user"));
        when(jdbc.queryForList(anyString(),anyString(),any(java.time.LocalDateTime.class))).thenReturn(java.util.List.of(Map.of("id","legacy","nickname","옛 별명")));
        auth.updateProfile("Bearer "+"x".repeat(43)," 새 성명 ",null,null,null);
        verify(jdbc).update(eq("UPDATE `user` SET full_name=?, nickname=?, birth_date=?, birth_year=?, gender=?, updated_at=? WHERE id=? AND deleted_at IS NULL"),
            eq("새 성명"),eq("새 성명"),isNull(),isNull(),isNull(),any(java.time.LocalDateTime.class),eq("legacy"));
    }

    @Test void legacyNicknameIsNotAssumedToBeARealName() {
        when(jdbc.queryForList(anyString(),anyString(),any(java.time.LocalDateTime.class))).thenReturn(java.util.List.of(Map.of("id","legacy","nickname","옛 별명")));
        assertThrows(ResponseStatusException.class,()->auth.updateProfile("Bearer "+"x".repeat(43),null,"옛 별명",null,null));
        verify(jdbc,never()).update(anyString(),any(Object[].class));
    }
}
