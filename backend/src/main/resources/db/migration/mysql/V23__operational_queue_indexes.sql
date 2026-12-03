CREATE INDEX ix_article_created ON support_article(published,created_at);
CREATE INDEX ix_ticket_created ON support_ticket(created_at);
CREATE INDEX ix_report_created ON moderation_report(created_at);
CREATE INDEX ix_deletion_requested ON account_deletion_request(requested_at);
CREATE INDEX ix_admin_audit_created ON admin_audit(created_at);
