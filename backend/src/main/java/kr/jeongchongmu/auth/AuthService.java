package kr.jeongchongmu.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.DateTimeException;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** 이메일 계정과 서버 발급 로그인 세션을 관리한다. */
@Service
public class AuthService {
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();
    // 계정이 없어도 비밀번호 해시 비교를 수행한다.
    private final String dummyHash = passwords.encode("not-a-real-user-password");

    public AuthService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    static LocalDateTime now() { return LocalDateTime.now(ZoneOffset.UTC); }
    static String id() { return UUID.randomUUID().toString(); }

    String randomToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static String email(String input) {
        String normalized = input == null ? "" : input.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 254 || !normalized.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "올바른 이메일을 입력해 주세요.");
        return normalized;
    }

    private static void validatePassword(String password) {
        if (password == null || password.length() < 8 ||
                !password.matches("(?s).*\\p{L}.*") || !password.matches("(?s).*[0-9].*"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "문자와 숫자를 모두 포함해 8자 이상 입력해 주세요.");
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "비밀번호가 너무 깁니다.");
    }

    private static String nickname(String value) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty() || name.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "별명은 1~50자로 입력해 주세요.");
        return name;
    }

    private static String fullName(String value) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty() || name.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "성명은 1~50자로 입력해 주세요.");
        return name;
    }

    private static LocalDate birthDate(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            if (!value.matches("\\d{4}-\\d{2}-\\d{2}")) throw new DateTimeException("format");
            LocalDate date = LocalDate.parse(value);
            if (date.isBefore(LocalDate.of(1900, 1, 1)) || date.isAfter(LocalDate.now(ZoneOffset.UTC)))
                throw new DateTimeException("range");
            return date;
        } catch (DateTimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "생년월일을 확인해 주세요.");
        }
    }

    private static String gender(String value) {
        if (value == null || value.isBlank()) return null;
        if (!List.of("female", "male", "other").contains(value))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "성별 선택을 확인해 주세요.");
        return value;
    }

    @Transactional
    public Map<String, Object> register(String inputEmail, String password, String inputFullName, String inputNickname, String inputBirthDate, String inputGender) {
        String normalized = email(inputEmail);
        validatePassword(password);
        String name = nickname(inputNickname);
        String legalName = fullName(inputFullName);
        LocalDate birth = birthDate(inputBirthDate);
        String selectedGender = gender(inputGender);
        String userId = id();
        LocalDateTime now = now();
        try {
            jdbc.update("INSERT INTO `user`(id,full_name,nickname,birth_date,birth_year,gender,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)", userId, legalName, name, birth, birth == null ? null : birth.getYear(), selectedGender, now, now);
            jdbc.update("INSERT INTO `local_account`(user_id,email,password_hash,created_at) VALUES (?,?,?,?)",
                userId, normalized, passwords.encode(password), now);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 가입된 이메일입니다.");
        }
        return issue(userId);
    }

    @Transactional
    public Map<String, Object> login(String inputEmail, String password) {
        String normalized = email(inputEmail);
        String input = password == null || password.getBytes(StandardCharsets.UTF_8).length > 72 ? "" : password;
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT a.user_id, a.password_hash FROM `local_account` a JOIN `user` u ON u.id=a.user_id WHERE a.email=? AND u.deleted_at IS NULL", normalized);
        String hash = rows.isEmpty() ? dummyHash : (String) rows.get(0).get("password_hash");
        if (!passwords.matches(input, hash) || rows.isEmpty())
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "이메일 또는 비밀번호가 올바르지 않습니다.");
        return issue((String) rows.get(0).get("user_id"));
    }

    Map<String, Object> issue(String userId) {
        String token = randomToken();
        LocalDateTime now = now();
        jdbc.update("INSERT INTO `auth_session`(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)",
            digest(token), userId, now, now.plusDays(30));
        Map<String, Object> user = jdbc.queryForMap("SELECT id,full_name AS fullName,nickname,DATE_FORMAT(birth_date, '%Y-%m-%d') AS birthDate,gender FROM `user` WHERE id=? AND deleted_at IS NULL", userId);
        return Map.of("accessToken", token, "tokenType", "Bearer", "expiresIn", 2592000, "user", user);
    }

    public Map<String, Object> me(String authorization) {
        String token = bearer(authorization);
        List<Map<String, Object>> rows = jdbc.queryForList(
            "SELECT u.id,u.full_name AS fullName,u.nickname,DATE_FORMAT(u.birth_date, '%Y-%m-%d') AS birthDate,u.gender FROM `auth_session` s JOIN `user` u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.deleted_at IS NULL",
            digest(token), now());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        return rows.get(0);
    }

    @Transactional
    public Map<String, Object> updateProfile(String authorization, String inputFullName, String inputNickname, String inputBirthDate, String inputGender) {
        Map<String,Object> current=me(authorization);
        String userId = (String) current.get("id");
        String legalName = inputFullName == null ? (String)current.get("fullName") : fullName(inputFullName);
        String name = nickname(inputNickname);
        LocalDate birth = birthDate(inputBirthDate);
        String selectedGender = gender(inputGender);
        jdbc.update("UPDATE `user` SET full_name=?, nickname=?, birth_date=?, birth_year=?, gender=?, updated_at=? WHERE id=? AND deleted_at IS NULL",
            legalName, name, birth, birth == null ? null : birth.getYear(), selectedGender, now(), userId);
        return me(authorization);
    }

    public void logout(String authorization) {
        jdbc.update("DELETE FROM `auth_session` WHERE token_hash=?", digest(bearer(authorization)));
    }

    public String sessionHash(String authorization) { return digest(bearer(authorization)); }

    private String bearer(String value) {
        if (value == null || !value.startsWith("Bearer ") || value.length() != 50)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        return value.substring(7);
    }
}
