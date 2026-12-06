-- Remove an obsolete UI notice only from editable, unscheduled privacy drafts.
-- Published/scheduled documents, consent history and other operator edits are preserved.
UPDATE legal_document
SET body = REPLACE(body, ' 영수증 자동 입력 버튼은 준비 중 안내이며 현재 영수증을 업로드하거나 OCR 분석을 하지 않습니다.', ''),
    updated_at = UTC_TIMESTAMP(6)
WHERE document_type = 'privacy'
  AND published = FALSE
  AND effective_at IS NULL
  AND LOCATE(' 영수증 자동 입력 버튼은 준비 중 안내이며 현재 영수증을 업로드하거나 OCR 분석을 하지 않습니다.', body) > 0;
