-- 회원이 직접 선택한 성별만 보관한다. 기존 회원과 미선택은 NULL이다.
ALTER TABLE users ADD COLUMN gender VARCHAR(16) NULL,
  ADD CONSTRAINT ck_users_gender CHECK (gender IN ('female', 'male', 'other'));
