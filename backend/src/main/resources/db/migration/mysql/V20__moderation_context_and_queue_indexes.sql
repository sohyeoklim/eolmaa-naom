ALTER TABLE moderation_report ADD COLUMN context_json TEXT NULL;
CREATE INDEX ix_report_owner_date ON moderation_report(user_id,created_at);
CREATE INDEX ix_report_queue ON moderation_report(status,created_at);
CREATE INDEX ix_support_queue ON support_ticket(status,created_at);
CREATE INDEX ix_deletion_queue ON account_deletion_request(status,requested_at);
CREATE INDEX ix_legal_current ON legal_document(published,effective_at);
