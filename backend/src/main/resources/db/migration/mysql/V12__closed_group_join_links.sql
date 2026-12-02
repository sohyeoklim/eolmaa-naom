CREATE TABLE group_join_link (
  group_id CHAR(36) NOT NULL PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(6) NOT NULL,
  CONSTRAINT fk_join_link_group FOREIGN KEY (group_id) REFERENCES shared_group(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE group_join_link_slot (
  group_id CHAR(36) NOT NULL,
  member_id VARCHAR(128) NOT NULL,
  PRIMARY KEY (group_id, member_id),
  CONSTRAINT fk_join_link_slot FOREIGN KEY (group_id) REFERENCES group_join_link(group_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
