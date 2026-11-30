-- 회원별 최신 백업 버전을 잠그고 동시 저장 충돌을 감지한다.
CREATE TABLE account_backup_heads (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_backup_head_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 회원이 직접 저장한 백업의 버전과 원본을 보존한다.
CREATE TABLE account_backups (
  user_id CHAR(36) NOT NULL,
  revision BIGINT NOT NULL,
  payload LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  PRIMARY KEY (user_id, revision),
  CONSTRAINT fk_account_backup_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
