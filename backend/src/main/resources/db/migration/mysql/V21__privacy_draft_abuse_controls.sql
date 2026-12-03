-- Only amend the unpublished technical draft. Published legal versions stay immutable.
UPDATE legal_document SET body=CONCAT(body,
'
추가된 보안 처리: 로그인·가입·삭제 요청의 과도한 호출을 제한하기 위해 접속 IP의 SHA-256 해시와 요청 종류별 카운터를 Redis에 최대 15분 보관합니다. 원 IP나 비밀번호를 이 키에 저장하지 않습니다. 프록시의 실제 접속 주소 전달과 접근 로그 보관 여부·기간은 운영 인프라 확인이 필요합니다. 해시 값도 재식별 가능성을 배제할 수 없는 보안 목적 정보입니다.'),updated_at=UTC_TIMESTAMP(6)
WHERE document_type='privacy' AND version='draft-1' AND published=FALSE;
