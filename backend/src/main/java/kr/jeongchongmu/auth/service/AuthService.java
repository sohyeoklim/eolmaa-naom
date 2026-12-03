package kr.jeongchongmu.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import kr.jeongchongmu.auth.repository.AuthRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** 이메일 계정과 서버 발급 로그인 세션을 관리한다. */
@Service
public class AuthService {
    private final AuthRepository accounts;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();
    // 계정이 없어도 비밀번호 해시 비교를 수행한다.
    private final String dummyHash = passwords.encode("not-a-real-user-password");

    public AuthService(AuthRepository accounts) { this.accounts = accounts; }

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

    static String email(String input) {
        String normalized = input == null ? "" : input.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 254 || !normalized.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "올바른 이메일을 입력해 주세요.");
        return normalized;
    }

    static void validatePassword(String password) {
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
            accounts.createUser(userId,legalName,name,birth,selectedGender,now);
            accounts.createCredentials(userId,normalized,passwords.encode(password),now);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 가입된 이메일입니다.");
        }
        return issue(userId);
    }

    @Transactional
    public Map<String, Object> login(String inputEmail, String password) {
        String normalized = email(inputEmail);
        String input = password == null || password.getBytes(StandardCharsets.UTF_8).length > 72 ? "" : password;
        List<Map<String, Object>> rows = accounts.lockCredentials(normalized);
        String hash = rows.isEmpty() ? dummyHash : (String) rows.get(0).get("password_hash");
        if (!passwords.matches(input, hash) || rows.isEmpty())
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "이메일 또는 비밀번호가 올바르지 않습니다.");
        return issue((String) rows.get(0).get("user_id"));
    }

    Map<String, Object> issue(String userId) {
        String token = randomToken();
        LocalDateTime now = now();
        accounts.createSession(digest(token),userId,now,now.plusDays(30));
        Map<String, Object> user = publicUser(accounts.user(userId));
        return Map.of("accessToken", token, "tokenType", "Bearer", "expiresIn", 2592000, "user", user);
    }

    public Map<String, Object> me(String authorization) {
        String token = bearer(authorization);
        List<Map<String, Object>> rows = accounts.sessionUser(digest(token),now());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        return publicUser(rows.get(0));
    }

    private Map<String,Object> publicUser(Map<String,Object> row) {
        var user = new java.util.LinkedHashMap<String,Object>();
        for(String field:List.of("id","fullName","nickname","birthDate","gender","email"))user.put(field,row.get(field));
        Object verified = row.get("emailVerified");
        user.put("emailVerified", Boolean.TRUE.equals(verified) || verified instanceof Number n && n.intValue()!=0);
        return user;
    }

    @Transactional
    public Map<String, Object> updateProfile(String authorization, String inputFullName, String inputNickname, String inputBirthDate, String inputGender) {
        Map<String,Object> current=me(authorization);
        String userId = (String) current.get("id");
        String legalName = inputFullName == null ? (String)current.get("fullName") : fullName(inputFullName);
        String name = nickname(inputNickname);
        LocalDate birth = birthDate(inputBirthDate);
        String selectedGender = gender(inputGender);
        accounts.updateProfile(userId,legalName,name,birth,selectedGender,now());
        return me(authorization);
    }

    public void logout(String authorization) {
        accounts.deleteSession(digest(bearer(authorization)));
    }

    public String reauthenticate(String authorization,String password) {
        String user=(String)me(authorization).get("id");
        var hashes=accounts.lockPassword(user);
        if(password==null||password.getBytes(StandardCharsets.UTF_8).length>72||hashes.isEmpty()||!passwords.matches(password,hashes.getFirst()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"현재 비밀번호를 확인해 주세요.");
        return user;
    }

    public String sessionHash(String authorization) { return digest(bearer(authorization)); }

    private String bearer(String value) {
        if (value == null || !value.startsWith("Bearer ") || value.length() != 50)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        return value.substring(7);
    }
}
