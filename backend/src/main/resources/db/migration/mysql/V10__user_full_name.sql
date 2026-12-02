-- Existing members keep their accounts; a nickname is not assumed to be a legal name.
ALTER TABLE `user` ADD COLUMN full_name VARCHAR(50) NULL;
