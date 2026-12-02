-- MySQL 8.0.16 이상. 시각은 UTC DATETIME(6), 금액은 원 단위 정수입니다.
-- 행 간 금액 합계, 종료 상태, 소유자 권한과 버전 갱신은 서비스 트랜잭션에서 검증해야 합니다.

-- 기존 백업 API의 데이터와 개정 이력을 보관한다.
CREATE TABLE backup_history (
  revision BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  payload LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 정총무 회원의 기본 정보와 탈퇴 상태를 관리한다.
CREATE TABLE users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nickname VARCHAR(50) NOT NULL,
  birth_year SMALLINT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  deleted_at DATETIME(6) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='정총무 회원의 기본 정보와 탈퇴 상태를 관리한다.';

-- 회원과 네이버 등 외부 로그인 계정의 연결을 관리한다.
CREATE TABLE user_auth_accounts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  provider VARCHAR(20) NOT NULL,
  provider_user_id VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_auth_provider_user UNIQUE (provider, provider_user_id),
  CONSTRAINT fk_auth_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원과 네이버 등 외부 로그인 계정의 연결을 관리한다.';

-- 회원이 자주 만나는 사람을 개인 친구 목록으로 관리한다.
CREATE TABLE friends (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL,
  name VARCHAR(50) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  deleted_at DATETIME(6) NULL,
  CONSTRAINT fk_friend_owner FOREIGN KEY (owner_user_id) REFERENCES users(id),
  CONSTRAINT uk_friend_owner_id UNIQUE (owner_user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원이 자주 만나는 사람을 개인 친구 목록으로 관리한다.';

-- 회원이 자주 만나는 친구들을 묶은 그룹을 관리한다.
CREATE TABLE friend_groups (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  deleted_at DATETIME(6) NULL,
  CONSTRAINT fk_friend_group_owner FOREIGN KEY (owner_user_id) REFERENCES users(id),
  CONSTRAINT uk_group_owner_id UNIQUE (owner_user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원이 자주 만나는 친구들을 묶은 그룹을 관리한다.';

-- 친구 그룹과 해당 그룹에 속한 친구의 관계를 관리한다.
CREATE TABLE friend_group_members (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL,
  group_id CHAR(36) NOT NULL,
  friend_id CHAR(36) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_group_friend UNIQUE (group_id, friend_id),
  CONSTRAINT fk_group_member_group FOREIGN KEY (owner_user_id, group_id) REFERENCES friend_groups(owner_user_id, id),
  CONSTRAINT fk_group_member_friend FOREIGN KEY (owner_user_id, friend_id) REFERENCES friends(owner_user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='친구 그룹과 해당 그룹에 속한 친구의 관계를 관리한다.';

-- 모임 또는 여행의 일정, 생성자, 진행 상태를 관리한다.
CREATE TABLE events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL,
  type VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL,
  closed_at DATETIME(6) NULL,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT fk_event_owner FOREIGN KEY (owner_user_id) REFERENCES users(id),
  CONSTRAINT chk_event_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_event_type CHECK (type IN ('MEETING', 'TRIP')),
  CONSTRAINT chk_event_status CHECK (status IN ('OPEN', 'CLOSED')),
  INDEX idx_events_owner (owner_user_id, status, start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='모임 또는 여행의 일정, 생성자, 진행 상태를 관리한다.';

-- 회원에게 부여된 모임 접근 권한을 관리한다.
CREATE TABLE event_members (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role VARCHAR(20) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_event_member UNIQUE (event_id, user_id),
  CONSTRAINT fk_member_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_member_user (user_id, event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원에게 부여된 모임 접근 권한을 관리한다.';

-- 모임 참여자와 모임별 표시 이름 및 순서를 관리한다.
CREATE TABLE event_participants (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  friend_id CHAR(36) NULL,
  user_id CHAR(36) NULL,
  display_name VARCHAR(50) NOT NULL,
  sort_order INT NOT NULL,
  is_active BIT(1) NOT NULL DEFAULT b'1',
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_participant_event_id UNIQUE (event_id, id),
  CONSTRAINT uk_participant_order UNIQUE (event_id, sort_order),
  CONSTRAINT fk_participant_event FOREIGN KEY (event_id) REFERENCES events(id),
  CONSTRAINT fk_participant_friend FOREIGN KEY (friend_id) REFERENCES friends(id),
  CONSTRAINT fk_participant_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='모임 참여자와 모임별 표시 이름 및 순서를 관리한다.';

-- 모임에서 발생한 지출과 결제자를 관리한다.
CREATE TABLE expenses (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  payer_participant_id CHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  expense_date DATE NOT NULL,
  amount BIGINT NOT NULL,
  is_sponsored BIT(1) NOT NULL DEFAULT b'0',
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_expense_event_id UNIQUE (event_id, id),
  CONSTRAINT fk_expense_payer FOREIGN KEY (event_id, payer_participant_id) REFERENCES event_participants(event_id, id),
  CONSTRAINT chk_expense_amount CHECK (amount > 0),
  INDEX idx_expense_event_date (event_id, expense_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='모임에서 발생한 지출과 결제자를 관리한다.';

-- 하나의 지출에 포함된 항목과 분배 방식을 관리한다.
CREATE TABLE expense_items (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  expense_id CHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  amount BIGINT NOT NULL,
  split_method VARCHAR(20) NOT NULL,
  sort_order INT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT uk_item_event_id UNIQUE (event_id, id),
  CONSTRAINT uk_item_order UNIQUE (expense_id, sort_order),
  CONSTRAINT fk_item_expense FOREIGN KEY (event_id, expense_id) REFERENCES expenses(event_id, id),
  CONSTRAINT chk_item_amount CHECK (amount >= 0),
  CONSTRAINT chk_item_method CHECK (split_method IN ('EQUAL', 'DIRECT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='하나의 지출에 포함된 항목과 분배 방식을 관리한다.';

-- 지출 항목별 참여자의 확정 부담액과 면제 여부를 관리한다.
CREATE TABLE expense_shares (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  expense_item_id CHAR(36) NOT NULL,
  participant_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL,
  amount BIGINT NOT NULL,
  CONSTRAINT uk_item_participant UNIQUE (expense_item_id, participant_id),
  CONSTRAINT fk_share_item FOREIGN KEY (event_id, expense_item_id) REFERENCES expense_items(event_id, id),
  CONSTRAINT fk_share_participant FOREIGN KEY (event_id, participant_id) REFERENCES event_participants(event_id, id),
  CONSTRAINT chk_share_amount CHECK (amount >= 0 AND (status <> 'EXEMPT' OR amount = 0)),
  CONSTRAINT chk_share_status CHECK (status IN ('CHARGED', 'EXEMPT')),
  INDEX idx_share_participant (participant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='지출 항목별 참여자의 확정 부담액과 면제 여부를 관리한다.';

-- 사용자가 확인한 모임 내 송금과 확인 취소 이력을 관리한다.
CREATE TABLE transfers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  from_participant_id CHAR(36) NOT NULL,
  to_participant_id CHAR(36) NOT NULL,
  amount BIGINT NOT NULL,
  confirmed_at DATETIME(6) NOT NULL,
  voided_at DATETIME(6) NULL,
  CONSTRAINT fk_transfer_from FOREIGN KEY (event_id, from_participant_id) REFERENCES event_participants(event_id, id),
  CONSTRAINT fk_transfer_to FOREIGN KEY (event_id, to_participant_id) REFERENCES event_participants(event_id, id),
  CONSTRAINT chk_transfer_people CHECK (from_participant_id <> to_participant_id),
  CONSTRAINT chk_transfer_amount CHECK (amount > 0),
  INDEX idx_transfer_event_confirmed (event_id, confirmed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='사용자가 확인한 모임 내 송금과 확인 취소 이력을 관리한다.';

-- 정산 시점의 지출과 송금 및 계산 결과 사본을 보존한다.
CREATE TABLE settlement_snapshots (
  id CHAR(36) NOT NULL PRIMARY KEY,
  event_id CHAR(36) NOT NULL,
  schema_version INT NOT NULL,
  snapshot_data JSON NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT fk_snapshot_event FOREIGN KEY (event_id) REFERENCES events(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='정산 시점의 지출과 송금 및 계산 결과 사본을 보존한다.';


