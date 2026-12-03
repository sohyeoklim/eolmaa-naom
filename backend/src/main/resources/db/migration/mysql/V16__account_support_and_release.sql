CREATE TABLE legal_document (
 id CHAR(36) PRIMARY KEY, document_type VARCHAR(30) NOT NULL, version VARCHAR(40) NOT NULL,
 title VARCHAR(160) NOT NULL, body LONGTEXT NOT NULL, effective_at DATETIME(6) NULL,
 published BOOLEAN NOT NULL DEFAULT FALSE, consent_required BOOLEAN NOT NULL DEFAULT FALSE,
 reconfirm BOOLEAN NOT NULL DEFAULT FALSE, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY uq_legal_version(document_type,version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE user_consent (
 user_id CHAR(36) NOT NULL, document_id CHAR(36) NOT NULL, accepted_at DATETIME(6) NOT NULL,
 withdrawn_at DATETIME(6) NULL, PRIMARY KEY(user_id,document_id),
 FOREIGN KEY(user_id) REFERENCES `user`(id), FOREIGN KEY(document_id) REFERENCES legal_document(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE user_profile_image (
 user_id CHAR(36) PRIMARY KEY, image_data MEDIUMBLOB NOT NULL, updated_at DATETIME(6) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE user_notification_setting (
 user_id CHAR(36) PRIMARY KEY, invitation BOOLEAN NOT NULL DEFAULT TRUE, group_change BOOLEAN NOT NULL DEFAULT TRUE,
 settlement_request BOOLEAN NOT NULL DEFAULT TRUE, settlement_complete BOOLEAN NOT NULL DEFAULT TRUE,
 reminder BOOLEAN NOT NULL DEFAULT TRUE, service_notice BOOLEAN NOT NULL DEFAULT TRUE, updated_at DATETIME(6) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE support_article (
 id CHAR(36) PRIMARY KEY, article_type VARCHAR(12) NOT NULL, title VARCHAR(160) NOT NULL, body LONGTEXT NOT NULL,
 category VARCHAR(40) NOT NULL, sort_order INT NOT NULL DEFAULT 0, pinned BOOLEAN NOT NULL DEFAULT FALSE,
 published BOOLEAN NOT NULL DEFAULT FALSE, created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL,
 INDEX ix_support_public(article_type,published,sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE support_ticket (
 id CHAR(36) PRIMARY KEY, user_id CHAR(36) NOT NULL, ticket_type VARCHAR(24) NOT NULL,
 title VARCHAR(160) NOT NULL, body TEXT NOT NULL, contact VARCHAR(254) NULL, status VARCHAR(16) NOT NULL,
 app_version VARCHAR(40) NULL, os_name VARCHAR(40) NULL, idempotency_key VARCHAR(80) NOT NULL,
 created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY uq_ticket_request(user_id,idempotency_key), INDEX ix_ticket_user(user_id,created_at),
 FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE support_reply (
 id CHAR(36) PRIMARY KEY, ticket_id CHAR(36) NOT NULL, admin_id CHAR(36) NOT NULL,
 body TEXT NOT NULL, created_at DATETIME(6) NOT NULL, FOREIGN KEY(ticket_id) REFERENCES support_ticket(id),
 FOREIGN KEY(admin_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE support_attachment (
 id CHAR(36) PRIMARY KEY, ticket_id CHAR(36) NOT NULL, image_data MEDIUMBLOB NOT NULL,
 FOREIGN KEY(ticket_id) REFERENCES support_ticket(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE user_block (
 user_id CHAR(36) NOT NULL, target_user_id CHAR(36) NOT NULL, created_at DATETIME(6) NOT NULL,
 PRIMARY KEY(user_id,target_user_id), FOREIGN KEY(user_id) REFERENCES `user`(id),
 FOREIGN KEY(target_user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE moderation_report (
 id CHAR(36) PRIMARY KEY, user_id CHAR(36) NOT NULL, group_id CHAR(36) NOT NULL, member_id VARCHAR(128) NULL,
 expense_id VARCHAR(128) NULL, reason VARCHAR(30) NOT NULL, detail TEXT NOT NULL,
 status VARCHAR(16) NOT NULL, resolution TEXT NULL, idempotency_key VARCHAR(80) NOT NULL,
 created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY uq_report_request(user_id,idempotency_key), FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE account_deletion_request (
 id CHAR(36) PRIMARY KEY, user_id CHAR(36) NOT NULL UNIQUE, status VARCHAR(20) NOT NULL,
 policy_version VARCHAR(40) NULL, requested_at DATETIME(6) NOT NULL, completed_at DATETIME(6) NULL,
 result_message TEXT NULL, FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE service_configuration (
 config_key VARCHAR(40) PRIMARY KEY, payload LONGTEXT NOT NULL, updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE app_version_policy (
 platform VARCHAR(12) PRIMARY KEY, latest_version VARCHAR(40) NOT NULL, minimum_version VARCHAR(40) NOT NULL,
 store_url VARCHAR(500) NULL, message VARCHAR(500) NOT NULL, updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE admin_user (
 user_id CHAR(36) PRIMARY KEY, created_at DATETIME(6) NOT NULL, FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE admin_audit (
 id CHAR(36) PRIMARY KEY, admin_id CHAR(36) NOT NULL, action VARCHAR(60) NOT NULL,
 target_id VARCHAR(128) NOT NULL, created_at DATETIME(6) NOT NULL, FOREIGN KEY(admin_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
