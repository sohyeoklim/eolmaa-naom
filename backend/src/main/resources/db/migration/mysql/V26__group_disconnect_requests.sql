CREATE TABLE group_disconnect_request (
 id CHAR(36) NOT NULL PRIMARY KEY,
 group_id CHAR(36) NOT NULL,
 user_id CHAR(36) NOT NULL,
 member_id VARCHAR(128) NOT NULL,
 membership_joined_at DATETIME(6) NOT NULL,
 status VARCHAR(16) NOT NULL,
 requested_at DATETIME(6) NOT NULL,
 resolved_at DATETIME(6) NULL,
 resolved_by CHAR(36) NULL,
 KEY ix_disconnect_group_status (group_id,status,requested_at),
 KEY ix_disconnect_member (group_id,user_id,requested_at),
 FOREIGN KEY (group_id) REFERENCES shared_group(id) ON DELETE CASCADE,
 FOREIGN KEY (user_id) REFERENCES `user`(id),
 FOREIGN KEY (resolved_by) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
