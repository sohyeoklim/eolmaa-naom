-- Existing display-name consumers now use the member's supplied full name.
-- Do not infer a real name for legacy accounts without one or alter historical ledgers.
UPDATE `user`
SET nickname = TRIM(full_name), updated_at = UTC_TIMESTAMP(6)
WHERE deleted_at IS NULL AND full_name IS NOT NULL AND TRIM(full_name) <> '';
