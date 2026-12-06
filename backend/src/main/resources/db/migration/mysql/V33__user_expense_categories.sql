CREATE TABLE expense_category (
  user_id CHAR(36) NOT NULL,
  id VARCHAR(32) NOT NULL,
  kind VARCHAR(10) NOT NULL,
  label VARCHAR(24) NOT NULL,
  normalized_label VARCHAR(100) NOT NULL,
  revision BIGINT NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (user_id, id),
  CONSTRAINT uk_expense_category_id UNIQUE (id),
  CONSTRAINT uk_expense_category_label UNIQUE (user_id, kind, normalized_label),
  CONSTRAINT fk_expense_category_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원별 수입·지출 사용자 카테고리, 숨긴 분류도 기존 내역을 위해 보존';
