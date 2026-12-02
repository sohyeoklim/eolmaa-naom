-- 실제 앱 기록도 인증된 회원별로 저장한다. 기존 공용 기기 기록은 자동 귀속하지 않는다.
-- 이전 기기 공용 저장소에서 만들어진 백업은 자동 노출하지 않는다.
ALTER TABLE account_backup ADD COLUMN account_scoped BIT(1) NOT NULL DEFAULT b'0';

CREATE TABLE account_data_head (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT fk_data_head_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 이전 버전을 보존하므로 복원 전 기록도 서버에 남는다.
CREATE TABLE account_data (
  user_id CHAR(36) NOT NULL,
  revision BIGINT NOT NULL,
  payload LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  PRIMARY KEY (user_id, revision),
  CONSTRAINT fk_data_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
