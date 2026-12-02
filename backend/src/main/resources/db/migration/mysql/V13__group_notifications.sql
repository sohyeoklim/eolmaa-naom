CREATE TABLE account_notification (
    id CHAR(36) PRIMARY KEY,
    sequence_id BIGINT NOT NULL AUTO_INCREMENT UNIQUE,
    user_id CHAR(36) NOT NULL,
    kind VARCHAR(32) NOT NULL,
    title VARCHAR(100) NOT NULL,
    body VARCHAR(320) NOT NULL,
    event_id VARCHAR(128),
    created_at DATETIME(6) NOT NULL,
    read_at DATETIME(6),
    FOREIGN KEY (user_id) REFERENCES `user`(id) ON DELETE CASCADE,
    INDEX notification_user_date (user_id, created_at, sequence_id),
    INDEX notification_user_unread (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE settlement_reminder (
    user_id CHAR(36) NOT NULL,
    owner_user_id CHAR(36) NOT NULL,
    event_id VARCHAR(128) NOT NULL,
    group_id CHAR(36),
    stage INT NOT NULL,
    next_at DATETIME(6),
    PRIMARY KEY (user_id, owner_user_id, event_id),
    FOREIGN KEY (user_id) REFERENCES `user`(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_user_id) REFERENCES `user`(id) ON DELETE CASCADE,
    FOREIGN KEY (group_id) REFERENCES shared_group(id) ON DELETE CASCADE,
    INDEX settlement_reminder_due (next_at, user_id),
    INDEX settlement_reminder_group (owner_user_id, event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO settlement_reminder (user_id, owner_user_id, event_id, group_id, stage, next_at)
SELECT m.user_id, g.owner_user_id, g.event_id, m.group_id, 0, CURRENT_TIMESTAMP(6)
FROM shared_group_member m JOIN shared_group g ON g.id=m.group_id;

CREATE TABLE notification_device (
    token VARCHAR(220) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    session_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    FOREIGN KEY (session_hash) REFERENCES auth_session(token_hash) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notification_push (
    notification_id CHAR(36) NOT NULL,
    token VARCHAR(220) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    ticket VARCHAR(128),
    next_at DATETIME(6) NOT NULL,
    PRIMARY KEY (notification_id, token),
    FOREIGN KEY (notification_id) REFERENCES account_notification(id) ON DELETE CASCADE,
    FOREIGN KEY (token) REFERENCES notification_device(token) ON DELETE CASCADE,
    INDEX notification_push_due (next_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
