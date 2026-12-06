CREATE TABLE friend_request_attempt (
    id CHAR(36) NOT NULL PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    attempted_at DATETIME(6) NOT NULL,
    KEY ix_friend_attempt_user_time (user_id, attempted_at),
    FOREIGN KEY (user_id) REFERENCES `user`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE friend_request_cooldown (
    user_low CHAR(36) NOT NULL,
    user_high CHAR(36) NOT NULL,
    available_at DATETIME(6) NOT NULL,
    PRIMARY KEY (user_low, user_high),
    FOREIGN KEY (user_low) REFERENCES `user`(id) ON DELETE CASCADE,
    FOREIGN KEY (user_high) REFERENCES `user`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
