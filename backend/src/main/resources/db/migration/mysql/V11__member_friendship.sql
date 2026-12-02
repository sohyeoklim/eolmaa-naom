CREATE TABLE member_friendship (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_low CHAR(36) NOT NULL,
  user_high CHAR(36) NOT NULL,
  requested_by CHAR(36) NOT NULL,
  status VARCHAR(10) NOT NULL,
  UNIQUE KEY uq_member_friendship_pair (user_low, user_high),
  KEY ix_member_friendship_high (user_high),
  CONSTRAINT fk_friendship_low FOREIGN KEY (user_low) REFERENCES `user`(id),
  CONSTRAINT fk_friendship_high FOREIGN KEY (user_high) REFERENCES `user`(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
