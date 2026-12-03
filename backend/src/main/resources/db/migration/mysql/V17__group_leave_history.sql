CREATE TABLE user_group_archive (
 user_id CHAR(36) NOT NULL, group_id CHAR(36) NOT NULL, payload LONGTEXT NOT NULL, left_at DATETIME(6) NOT NULL,
 PRIMARY KEY(user_id,group_id), FOREIGN KEY(user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
