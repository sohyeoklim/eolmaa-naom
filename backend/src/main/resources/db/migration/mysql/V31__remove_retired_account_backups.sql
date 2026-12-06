-- Manual account backup/restore has been retired. Remove its storage even when V29 retained rows.
-- Current account_data/account_data_head documents and all shared ledgers are unchanged.
DROP TABLE IF EXISTS account_backup;
DROP TABLE IF EXISTS account_backup_head;
