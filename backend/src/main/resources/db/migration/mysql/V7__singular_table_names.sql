-- 기존 레코드와 외래키를 유지하면서 애플리케이션 테이블명을 단수형으로 통일한다.
-- V1~V6는 적용된 DB의 Flyway 체크섬을 보존하기 위해 수정하지 않는다.
RENAME TABLE
  `users` TO `user`,
  `friends` TO `friend`,
  `friend_groups` TO `friend_group`,
  `friend_group_members` TO `friend_group_member`,
  `events` TO `event`,
  `event_members` TO `event_member`,
  `event_participants` TO `event_participant`,
  `expenses` TO `expense`,
  `expense_items` TO `expense_item`,
  `expense_shares` TO `expense_share`,
  `transfers` TO `transfer`,
  `settlement_snapshots` TO `settlement_snapshot`,
  `local_accounts` TO `local_account`,
  `auth_sessions` TO `auth_session`,
  `account_backup_heads` TO `account_backup_head`,
  `account_backups` TO `account_backup`;
