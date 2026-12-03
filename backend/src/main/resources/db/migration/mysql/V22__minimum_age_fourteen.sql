-- Operator decision: registration is limited to ages 14 and older.
-- No guardian information is collected and no guardian consent workflow is enabled.
INSERT INTO service_configuration(config_key,payload,updated_at)
VALUES ('operator','{"minimumAge":14}',UTC_TIMESTAMP(6))
ON DUPLICATE KEY UPDATE payload=JSON_SET(payload,'$.minimumAge',14),updated_at=UTC_TIMESTAMP(6);
UPDATE legal_document SET body=CONCAT(body,
'
가입 대상(운영자 확정): 만 14세 이상만 가입할 수 있습니다. 가입 시 14세 이상 여부를 확인하고 확인 시각을 기록합니다. 연령 확인을 위해 생년월일을 필수로 요구하지 않으며 법정대리인 이름·연락처·동의 내역을 수집하거나 법정대리인 동의 메일을 보내는 기능은 제공하지 않습니다. 만 14세 미만은 가입할 수 없습니다. 최종 약관·개인정보 문구의 법률 검토와 시행일 확정은 별도로 필요합니다.'),updated_at=UTC_TIMESTAMP(6)
WHERE document_type IN ('terms','privacy') AND version='draft-1' AND published=FALSE;
