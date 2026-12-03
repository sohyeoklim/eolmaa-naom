package kr.jeongchongmu.user.repository;

import java.util.List;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {
    private final JdbcTemplate jdbc;
    public UserRepository(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public List<byte[]> profileImage(String user) { return jdbc.query("SELECT image_data FROM user_profile_image WHERE user_id=?",(rs,n)->rs.getBytes(1),user); }
    public void saveProfileImage(String user,byte[] image) {
        jdbc.update("INSERT INTO user_profile_image(user_id,image_data,updated_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE image_data=VALUES(image_data),updated_at=VALUES(updated_at)",user,image,ServiceValues.now());
    }
    public void removeProfileImage(String user) { jdbc.update("DELETE FROM user_profile_image WHERE user_id=?",user); }
    public static void requireActive(JdbcTemplate jdbc,String user) {
        if(jdbc.queryForList("SELECT id FROM `user` WHERE id=? AND deleted_at IS NULL FOR UPDATE",String.class,user).isEmpty())
            throw ServiceValues.error(HttpStatus.UNAUTHORIZED,"탈퇴한 계정이에요. 다시 로그인해 주세요.");
    }
}
