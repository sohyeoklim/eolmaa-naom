package kr.jeongchongmu.admin.config;

import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Explicit server-side initial operator provisioning; no default credentials and no fabricated consents. */
@Component
public class AdminBootstrap implements ApplicationRunner {
 private final JdbcTemplate jdbc;private final AuthService auth;private final Environment env;
 public AdminBootstrap(JdbcTemplate jdbc,AuthService auth,Environment env){this.jdbc=jdbc;this.auth=auth;this.env=env;}
 @Override @Transactional public void run(ApplicationArguments args){String email=env.getProperty("JEONGCHONGMU_BOOTSTRAP_ADMIN_EMAIL","");if(email.isBlank())return;
  String password=env.getRequiredProperty("JEONGCHONGMU_BOOTSTRAP_ADMIN_PASSWORD"),name=env.getRequiredProperty("JEONGCHONGMU_BOOTSTRAP_ADMIN_NAME"),nickname=env.getRequiredProperty("JEONGCHONGMU_BOOTSTRAP_ADMIN_NICKNAME");
  boolean exists=!jdbc.queryForList("SELECT user_id FROM local_account WHERE email=?",String.class,email.trim().toLowerCase(java.util.Locale.ROOT)).isEmpty();
  var session=exists?auth.login(email,password):auth.register(email,password,name,nickname,null,null);String user=(String)((java.util.Map<?,?>)session.get("user")).get("id");
  jdbc.update("INSERT INTO admin_user(user_id,created_at) VALUES (?,?) ON DUPLICATE KEY UPDATE user_id=user_id",user,ServiceValues.now());
  auth.logout("Bearer "+session.get("accessToken"));
 }
}
