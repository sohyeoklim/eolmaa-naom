-- 개인 가계부는 모임 공유 원장과 분리해 소유자만 접근한다. 기존 기록은 변경하지 않는다.
CREATE TABLE personal_ledger_entry (
  user_id CHAR(36) NOT NULL,
  id VARCHAR(64) NOT NULL,
  revision BIGINT NOT NULL,
  kind VARCHAR(10) NOT NULL,
  amount BIGINT NOT NULL,
  category VARCHAR(32) NOT NULL,
  entry_date DATE NOT NULL,
  title VARCHAR(100) NOT NULL,
  memo VARCHAR(500) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  deleted_at DATETIME(6) NULL,
  PRIMARY KEY (user_id, id),
  INDEX idx_personal_ledger_month (user_id, entry_date, id),
  CONSTRAINT fk_personal_ledger_user FOREIGN KEY (user_id) REFERENCES `user`(id),
  CONSTRAINT ck_personal_ledger_kind CHECK (CASE WHEN kind = 'expense' THEN 1 WHEN kind = 'income' THEN 1 ELSE 0 END = 1),
  CONSTRAINT ck_personal_ledger_amount CHECK (amount > 0 AND amount <= 9007199254740991)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='소유자 전용 개인 수입·지출 원장';
