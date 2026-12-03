package kr.jeongchongmu.auth.repository;

import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Credential and session SQL; validation and credential hashing belong to the service. */
@Repository
public class AuthRepository {
    private final JdbcTemplate jdbc;
    public AuthRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }

    public void createUser(String id,String fullName,String nickname,LocalDate birth,String gender,LocalDateTime now) {
        jdbc.update("INSERT INTO `user`(id,full_name,nickname,birth_date,birth_year,gender,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",id,fullName,nickname,birth,birth==null?null:birth.getYear(),gender,now,now);
    }
    public void createCredentials(String user,String email,String hash,LocalDateTime now) {
        jdbc.update("INSERT INTO `local_account`(user_id,email,password_hash,created_at) VALUES (?,?,?,?)",user,email,hash,now);
    }
    public List<Map<String,Object>> lockCredentials(String email) {
        return jdbc.queryForList("SELECT a.user_id, a.password_hash FROM `local_account` a JOIN `user` u ON u.id=a.user_id WHERE a.email=? AND u.deleted_at IS NULL FOR UPDATE",email);
    }
    public void createSession(String hash,String user,LocalDateTime now,LocalDateTime expires) {
        jdbc.update("INSERT INTO `auth_session`(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)",hash,user,now,expires);
    }
    public Map<String,Object> user(String user) {
        return jdbc.queryForMap("SELECT u.id,u.full_name AS fullName,u.nickname,DATE_FORMAT(u.birth_date, '%Y-%m-%d') AS birthDate,u.gender,a.email,a.email_verified_at IS NOT NULL AS emailVerified FROM `user` u LEFT JOIN local_account a ON a.user_id=u.id WHERE u.id=? AND u.deleted_at IS NULL",user);
    }
    public List<Map<String,Object>> sessionUser(String hash,LocalDateTime now) {
        return jdbc.queryForList("SELECT u.id,u.full_name AS fullName,u.nickname,DATE_FORMAT(u.birth_date, '%Y-%m-%d') AS birthDate,u.gender,a.email,a.email_verified_at IS NOT NULL AS emailVerified FROM `auth_session` s JOIN `user` u ON u.id=s.user_id LEFT JOIN local_account a ON a.user_id=u.id WHERE s.token_hash=? AND s.expires_at>? AND u.deleted_at IS NULL",hash,now);
    }
    public void updateProfile(String user,String name,String nickname,LocalDate birth,String gender,LocalDateTime now) {
        jdbc.update("UPDATE `user` SET full_name=?, nickname=?, birth_date=?, birth_year=?, gender=?, updated_at=? WHERE id=? AND deleted_at IS NULL",name,nickname,birth,birth==null?null:birth.getYear(),gender,now,user);
    }
    public void deleteSession(String hash) { jdbc.update("DELETE FROM `auth_session` WHERE token_hash=?",hash); }
    public List<String> lockPassword(String user) { return jdbc.queryForList("SELECT password_hash FROM local_account WHERE user_id=? FOR UPDATE",String.class,user); }
    public List<Map<String,Object>> emailForUser(String user) { return jdbc.queryForList("SELECT a.email FROM local_account a JOIN `user` u ON u.id=a.user_id WHERE a.user_id=? AND u.deleted_at IS NULL",user); }
    public List<Map<String,Object>> lockAccountByEmail(String email) { return jdbc.queryForList("SELECT a.user_id FROM local_account a JOIN `user` u ON u.id=a.user_id WHERE a.email=? AND u.deleted_at IS NULL FOR UPDATE",email); }
    public boolean lockActiveAccount(String user) { return !jdbc.queryForList("SELECT a.user_id FROM local_account a JOIN `user` u ON u.id=a.user_id WHERE a.user_id=? AND u.deleted_at IS NULL FOR UPDATE",user).isEmpty(); }
    public void verifyEmail(String user,LocalDateTime now) { jdbc.update("UPDATE local_account SET email_verified_at=COALESCE(email_verified_at,?) WHERE user_id=?",now,user); }
    public int resetVerifiedPassword(String user,String hash) { return jdbc.update("UPDATE local_account SET password_hash=? WHERE user_id=? AND email_verified_at IS NOT NULL",hash,user); }
    public void deleteUserSessions(String user) { jdbc.update("DELETE FROM auth_session WHERE user_id=?",user); }
}
