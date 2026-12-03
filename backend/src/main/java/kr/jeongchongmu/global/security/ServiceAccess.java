package kr.jeongchongmu.global.security;

import java.util.*;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ServiceAccess {
 private final JdbcTemplate jdbc; private final AuthService auth; private final Set<String> adminIds;
 public ServiceAccess(JdbcTemplate jdbc,AuthService auth,@Value("${JEONGCHONGMU_ADMIN_USER_IDS:}") String ids){this.jdbc=jdbc;this.auth=auth;adminIds=new HashSet<>(Arrays.asList(ids.split(",")));}

 public String reauthenticate(String authorization,String password){return auth.reauthenticate(authorization,password);}
 public Map<String,Object> profile(String authorization){return auth.me(authorization);}
 public String user(String authorization){return (String)auth.me(authorization).get("id");}
 public boolean isAdmin(String user){return adminIds.contains(user)||!jdbc.queryForList("SELECT user_id FROM admin_user WHERE user_id=?",String.class,user).isEmpty();}
 public String admin(String authorization){String user=user(authorization);if(!isAdmin(user))throw ServiceValues.error(HttpStatus.FORBIDDEN,"관리자 권한이 필요해요.");return user;}
 public void audit(String admin,String action,String target){jdbc.update("INSERT INTO admin_audit(id,admin_id,action,target_id,created_at) VALUES (?,?,?,?,?)",ServiceValues.id(),admin,action,target,ServiceValues.now());}
}
