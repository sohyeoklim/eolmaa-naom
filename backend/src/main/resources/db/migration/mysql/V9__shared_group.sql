-- Sharing grants access to exactly one event in its owner's account document.
-- Guest people stay in that document; membership is linked only after acceptance.
CREATE TABLE shared_group (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL,
  event_id VARCHAR(128) NOT NULL,
  owner_member_id VARCHAR(128) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  UNIQUE KEY uq_shared_group_owner_event (owner_user_id,event_id),
  CONSTRAINT fk_shared_group_owner FOREIGN KEY (owner_user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE shared_group_member (
  group_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  member_id VARCHAR(128) NOT NULL,
  joined_at DATETIME(6) NOT NULL,
  PRIMARY KEY (group_id,user_id),
  UNIQUE KEY uq_shared_group_member_slot (group_id,member_id),
  CONSTRAINT fk_shared_member_group FOREIGN KEY (group_id) REFERENCES shared_group(id),
  CONSTRAINT fk_shared_member_user FOREIGN KEY (user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE group_invitation (
  id CHAR(36) NOT NULL PRIMARY KEY,
  group_id CHAR(36) NOT NULL,
  member_id VARCHAR(128) NOT NULL,
  target_user_id CHAR(36) NOT NULL,
  status VARCHAR(16) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  responded_at DATETIME(6) NULL,
  KEY ix_invitation_inbox (target_user_id,status,expires_at),
  KEY ix_invitation_group (group_id,status),
  CONSTRAINT fk_invitation_group FOREIGN KEY (group_id) REFERENCES shared_group(id),
  CONSTRAINT fk_invitation_user FOREIGN KEY (target_user_id) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
