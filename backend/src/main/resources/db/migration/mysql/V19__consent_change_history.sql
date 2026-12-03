CREATE TABLE user_consent_event (
 id CHAR(36) PRIMARY KEY, user_id CHAR(36) NOT NULL, document_id CHAR(36) NOT NULL,
 accepted BOOLEAN NOT NULL, occurred_at DATETIME(6) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES `user`(id), FOREIGN KEY(document_id) REFERENCES legal_document(id),
 INDEX ix_consent_event_user(user_id,occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE registration_age_confirmation (
 user_id CHAR(36) PRIMARY KEY, minimum_age INT NOT NULL, confirmed_at DATETIME(6) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
