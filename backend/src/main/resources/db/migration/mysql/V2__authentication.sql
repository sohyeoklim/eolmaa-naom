-- 이메일 로그인에 필요한 비밀번호 해시를 보관한다.
CREATE TABLE local_accounts (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_local_email UNIQUE (email),
  CONSTRAINT fk_local_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='이메일 로그인 계정과 비밀번호 해시를 관리한다.';

-- 서버가 발급한 로그인 토큰의 해시와 만료 시간을 관리한다.
CREATE TABLE auth_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_session_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='로그인 토큰의 해시와 만료 시각을 관리한다.';

-- 네이버 로그인 요청의 일회용 상태값과 앱 확인값을 보관한다.
CREATE TABLE naver_login_attempts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  state_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  verifier_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status VARCHAR(20) NOT NULL,
  user_id CHAR(36) NULL,
  expires_at DATETIME(6) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_naver_state UNIQUE (state_hash),
  CONSTRAINT fk_naver_attempt_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_naver_attempt_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='네이버 로그인 시도의 상태와 유효 기간을 관리한다.';
