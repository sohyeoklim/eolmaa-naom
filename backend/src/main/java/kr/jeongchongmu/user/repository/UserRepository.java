package kr.jeongchongmu.user.repository;

import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

public final class UserRepository {
    private UserRepository() {}
    public static void requireActive(JdbcTemplate jdbc,String user) {
        if(jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL FOR UPDATE",String.class,user).isEmpty())
            throw ServiceValues.error(HttpStatus.UNAUTHORIZED,"탈퇴한 계정이에요. 다시 로그인해 주세요.");
    }
}
