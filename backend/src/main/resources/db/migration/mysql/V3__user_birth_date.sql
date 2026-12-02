-- 회원이 선택적으로 입력한 생년월일을 보관한다.
ALTER TABLE users ADD COLUMN birth_date DATE NULL;
