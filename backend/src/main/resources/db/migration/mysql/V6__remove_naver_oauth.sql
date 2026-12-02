-- 이메일 가입·로그인만 사용한다. 회원·비밀번호·세션·정산·백업 기록은 유지한다.
-- 기존 적용 이력의 체크섬을 보존하기 위해 V1/V2는 수정하지 않는다.
DROP TABLE IF EXISTS naver_login_attempts;
DROP TABLE IF EXISTS user_auth_accounts;
