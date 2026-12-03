-- Keep deleted owners' ledgers outside their personal account-data revisions.
CREATE TABLE account_settlement_archive (
 id CHAR(36) PRIMARY KEY,
 deletion_request_id CHAR(36) NOT NULL,
 event_id VARCHAR(128) NOT NULL,
 archive_reason VARCHAR(32) NOT NULL,
 payload LONGTEXT NOT NULL,
 archived_at DATETIME(6) NOT NULL,
 UNIQUE KEY uq_deleted_account_event(deletion_request_id,event_id),
 FOREIGN KEY(deletion_request_id) REFERENCES account_deletion_request(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
