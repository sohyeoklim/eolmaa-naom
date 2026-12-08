CREATE TABLE ledger_goal_setting (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  threshold_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  revision BIGINT NOT NULL,
  CONSTRAINT fk_ledger_goal_setting_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE ledger_month_goal (
  user_id CHAR(36) NOT NULL,
  goal_month CHAR(7) NOT NULL,
  amount BIGINT NULL,
  revision BIGINT NOT NULL,
  notified_level INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id,goal_month),
  CONSTRAINT fk_ledger_month_goal_user FOREIGN KEY (user_id) REFERENCES `user`(id),
  CONSTRAINT ck_ledger_month_goal_amount CHECK (amount IS NULL OR (amount > 0 AND amount <= 9007199254740991)),
  CONSTRAINT ck_ledger_month_goal_level CHECK (CASE WHEN notified_level=0 THEN 1 WHEN notified_level=80 THEN 1 WHEN notified_level=100 THEN 1 ELSE 0 END=1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE ledger_goal_notice (
  user_id CHAR(36) NOT NULL,
  goal_month CHAR(7) NOT NULL,
  notice_kind VARCHAR(32) NOT NULL,
  PRIMARY KEY (user_id,goal_month,notice_kind),
  CONSTRAINT fk_ledger_goal_notice_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
