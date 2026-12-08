ALTER TABLE moderation_report ADD COLUMN resolved_at DATETIME(6) NULL;
UPDATE moderation_report SET resolved_at=updated_at WHERE status='resolved';
CREATE INDEX ix_report_retention ON moderation_report(status,resolved_at,id);
CREATE INDEX ix_ticket_retention ON support_ticket(created_at,id);
CREATE INDEX ix_archive_retention ON account_settlement_archive(archived_at,id);
CREATE INDEX ix_audit_retention ON admin_audit(created_at,id);
ALTER TABLE admin_audit ADD COLUMN source_ip VARCHAR(64) NULL;
ALTER TABLE admin_audit ADD COLUMN request_method VARCHAR(16) NULL;
ALTER TABLE admin_audit ADD COLUMN request_path VARCHAR(300) NULL;
CREATE TABLE retention_run (
 id CHAR(36) PRIMARY KEY,
 completed_at DATETIME(6) NOT NULL,
 tickets_deleted INT NOT NULL,
 reports_deleted INT NOT NULL,
 archives_deleted INT NOT NULL,
 audit_deleted INT NOT NULL,
 INDEX ix_retention_run_date(completed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
