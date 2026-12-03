ALTER TABLE local_account ADD COLUMN email_verified_at DATETIME(6) NULL;

CREATE TABLE email_challenge_gate (
    email_hash CHAR(64) NOT NULL,
    purpose VARCHAR(20) NOT NULL,
    window_started DATETIME(6) NOT NULL,
    requests INT NOT NULL,
    last_sent_at DATETIME(6) NOT NULL,
    PRIMARY KEY (email_hash, purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE email_challenge (
    id CHAR(36) PRIMARY KEY,
    email_hash CHAR(64) NOT NULL,
    user_id CHAR(36) NULL,
    purpose VARCHAR(20) NOT NULL,
    code_hash VARCHAR(100) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    expires_at DATETIME(6) NOT NULL,
    consumed_at DATETIME(6) NULL,
    reset_token_hash CHAR(64) NULL UNIQUE,
    reset_expires_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES `user`(id) ON DELETE CASCADE,
    INDEX email_challenge_recipient (email_hash, purpose),
    INDEX email_challenge_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
