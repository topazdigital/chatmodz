-- Chatmodz owns this database.
-- Run this script against a dedicated MySQL 8 database before enabling live adapters.
-- Secrets (adapter signing keys and operator activation codes) are stored as hashes.

CREATE TABLE IF NOT EXISTS sites (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  internal_name VARCHAR(120) NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  status ENUM('active', 'paused', 'disconnected') NOT NULL DEFAULT 'active',
  integration_type ENUM('webhook', 'api', 'hybrid') NOT NULL,
  signing_secret_hash CHAR(64) NULL,
  secret_env_key VARCHAR(160) NULL,
  endpoint_base_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  member_photo_url VARCHAR(500) NULL,
  managed_profile_photo_url VARCHAR(500) NULL,
  lock_expires_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY sites_internal_name_unique (internal_name),
  KEY sites_status_idx (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operators (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('operator', 'recruiter', 'admin') NOT NULL DEFAULT 'operator',
  status ENUM('pending', 'training', 'active', 'suspended', 'rejected') NOT NULL DEFAULT 'pending',
  recruiter_id BIGINT UNSIGNED NULL,
  last_active_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY operators_public_id_unique (public_id),
  UNIQUE KEY operators_email_unique (email),
  KEY operators_status_idx (status),
  KEY operators_recruiter_idx (recruiter_id),
  CONSTRAINT operators_recruiter_fk FOREIGN KEY (recruiter_id) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_levels (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  rate_minor INT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'EUR',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY operator_levels_slug_unique (slug),
  KEY operator_levels_active_idx (active, rate_minor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_level_assignments (
  operator_id BIGINT UNSIGNED NOT NULL,
  level_id BIGINT UNSIGNED NOT NULL,
  assigned_by BIGINT UNSIGNED NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (operator_id),
  KEY level_assignments_level_idx (level_id),
  CONSTRAINT level_assignments_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE,
  CONSTRAINT level_assignments_level_fk FOREIGN KEY (level_id) REFERENCES operator_levels (id) ON DELETE RESTRICT,
  CONSTRAINT level_assignments_admin_fk FOREIGN KEY (assigned_by) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_applications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  location VARCHAR(160) NULL,
  experience TEXT NULL,
  status ENUM('pending', 'approved', 'training', 'active', 'rejected') NOT NULL DEFAULT 'pending',
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY applications_status_created_idx (status, created_at),
  CONSTRAINT applications_reviewed_by_fk FOREIGN KEY (reviewed_by) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_activation_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  code_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  revoked_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY activation_code_hash_unique (code_hash),
  KEY activation_operator_idx (operator_id),
  CONSTRAINT activation_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_password_resets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY password_resets_token_unique (token_hash),
  KEY password_resets_operator_idx (operator_id, created_at),
  CONSTRAINT password_resets_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_assessments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  status ENUM('in_progress', 'submitted', 'approved', 'rejected') NOT NULL DEFAULT 'in_progress',
  passage_id TINYINT UNSIGNED NOT NULL,
  typed_text MEDIUMTEXT NULL,
  typing_wpm DECIMAL(6,2) NULL,
  typing_accuracy DECIMAL(5,2) NULL,
  quiz_answers_json JSON NULL,
  quiz_score DECIMAL(5,2) NULL,
  practice_responses_json JSON NULL,
  policy_version VARCHAR(32) NULL,
  rules_acknowledged_at TIMESTAMP NULL,
  auto_passed BOOLEAN NOT NULL DEFAULT FALSE,
  reviewer_note VARCHAR(1000) NULL,
  started_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  submitted_at TIMESTAMP NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY assessments_operator_latest_idx (operator_id, id),
  KEY assessments_review_idx (status, auto_passed, submitted_at),
  CONSTRAINT assessments_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE,
  CONSTRAINT assessments_reviewer_fk FOREIGN KEY (reviewed_by) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_id BIGINT UNSIGNED NOT NULL,
  external_conversation_id VARCHAR(255) NOT NULL,
  member_alias VARCHAR(160) NOT NULL,
  managed_profile_alias VARCHAR(160) NOT NULL,
  managed_profile_external_id VARCHAR(255) NULL,
  member_photo_url VARCHAR(500) NULL,
  managed_profile_photo_url VARCHAR(500) NULL,
  member_profile_json JSON NULL,
  managed_profile_profile_json JSON NULL,
  priority ENUM('normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  status ENUM('open', 'waiting', 'closed') NOT NULL DEFAULT 'open',
  assigned_operator_id BIGINT UNSIGNED NULL,
  operator_notes TEXT NULL,
  operator_notes_updated_at TIMESTAMP NULL,
  operator_notes_updated_by BIGINT UNSIGNED NULL,
  last_message_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY conversation_external_unique (site_id, external_conversation_id),
  KEY conversations_queue_idx (status, assigned_operator_id, last_message_at),
  CONSTRAINT conversations_site_fk FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE RESTRICT,
  CONSTRAINT conversations_operator_fk FOREIGN KEY (assigned_operator_id) REFERENCES operators (id) ON DELETE SET NULL,
  CONSTRAINT conversations_notes_operator_fk FOREIGN KEY (operator_notes_updated_by) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversation_operator_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  operator_id BIGINT UNSIGNED NULL,
  operator_name VARCHAR(160) NOT NULL,
  note_text TEXT NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  legacy_note_source TINYINT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY conversation_notes_legacy_unique (conversation_id, legacy_note_source),
  KEY conversation_notes_history_idx (conversation_id, created_at, id),
  CONSTRAINT conversation_notes_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
  CONSTRAINT conversation_notes_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_safety_escalations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  operator_id BIGINT UNSIGNED NOT NULL,
  category ENUM('underage', 'illegal_activity', 'suicidal_intent_with_means', 'persistent_racism') NOT NULL,
  details VARCHAR(1000) NULL,
  status ENUM('open', 'reviewed', 'resolved') NOT NULL DEFAULT 'open',
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY safety_escalations_status_created_idx (status, created_at),
  KEY safety_escalations_operator_idx (operator_id, created_at),
  CONSTRAINT safety_escalations_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
  CONSTRAINT safety_escalations_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE,
  CONSTRAINT safety_escalations_reviewer_fk FOREIGN KEY (reviewed_by) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversation_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  operator_id BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY assignments_active_idx (conversation_id, released_at),
  CONSTRAINT assignments_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
  CONSTRAINT assignments_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  external_message_id VARCHAR(255) NULL,
  sender_type ENUM('member', 'managed_profile', 'system') NOT NULL,
  body TEXT NOT NULL,
  media_proxy_url VARCHAR(500) NULL,
  media_type VARCHAR(40) NULL,
  media_privacy VARCHAR(12) NULL,
  delivery_status ENUM('received', 'queued', 'delivered', 'failed') NOT NULL DEFAULT 'received',
  sent_by_operator_id BIGINT UNSIGNED NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY messages_external_unique (conversation_id, external_message_id),
  KEY messages_conversation_sent_idx (conversation_id, sent_at),
  KEY messages_conversation_latest_idx (conversation_id, sender_type, sent_at, id),
  KEY messages_operator_sent_idx (sent_by_operator_id, sent_at),
  CONSTRAINT messages_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE CASCADE,
  CONSTRAINT messages_operator_fk FOREIGN KEY (sent_by_operator_id) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One private thread per operator with their team lead (the recruiter who
-- recruited them) and every administrator. The API also creates this table on
-- start, so a deploy needs no manual database step.
CREATE TABLE IF NOT EXISTS operator_team_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  author_operator_id BIGINT UNSIGNED NULL,
  author_role ENUM('operator', 'recruiter', 'admin') NOT NULL,
  body VARCHAR(2000) NOT NULL,
  read_by_operator_at TIMESTAMP NULL DEFAULT NULL,
  read_by_staff_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY team_messages_thread_idx (operator_id, id),
  KEY team_messages_unread_idx (operator_id, author_role, read_by_staff_at),
  CONSTRAINT team_messages_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE,
  CONSTRAINT team_messages_author_fk FOREIGN KEY (author_operator_id) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_earnings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  message_id BIGINT UNSIGNED NOT NULL,
  operator_id BIGINT UNSIGNED NOT NULL,
  level_id BIGINT UNSIGNED NOT NULL,
  rate_minor INT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL,
  status ENUM('pending', 'paid', 'void') NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY earnings_message_unique (message_id),
  KEY earnings_operator_created_idx (operator_id, created_at),
  KEY earnings_level_created_idx (level_id, created_at),
  KEY earnings_status_idx (status, created_at),
  CONSTRAINT earnings_message_fk FOREIGN KEY (message_id) REFERENCES messages (id) ON DELETE CASCADE,
  CONSTRAINT earnings_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE RESTRICT,
  CONSTRAINT earnings_level_fk FOREIGN KEY (level_id) REFERENCES operator_levels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_push_subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  endpoint VARCHAR(1000) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth_key VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY push_endpoint_unique (endpoint(255)),
  KEY push_operator_idx (operator_id),
  CONSTRAINT push_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Initial levels are only inserted when their slug is new, so reapplying this
-- schema never overwrites rates that an administrator has edited.
INSERT IGNORE INTO operator_levels (name, slug, description, rate_minor, currency, is_default)
VALUES
  ('Beginner', 'beginner', 'New operators building consistency and learning the workflow.', 5, 'EUR', TRUE),
  ('Developing', 'developing', 'Operators who meet quality and reliability expectations.', 10, 'EUR', FALSE),
  ('Experienced', 'experienced', 'Trusted operators with a strong history of quality replies.', 15, 'EUR', FALSE);

CREATE TABLE IF NOT EXISTS integration_deliveries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_id BIGINT UNSIGNED NOT NULL,
  direction ENUM('incoming', 'outgoing') NOT NULL,
  external_event_id VARCHAR(255) NOT NULL,
  conversation_id BIGINT UNSIGNED NULL,
  status ENUM('received', 'processed', 'delivered', 'failed') NOT NULL DEFAULT 'received',
  attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
  error_message VARCHAR(500) NULL,
  payload_json JSON NULL,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  delivered_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY deliveries_event_unique (site_id, direction, external_event_id),
  KEY deliveries_status_received_idx (status, received_at),
  KEY deliveries_site_status_idx (site_id, status),
  KEY deliveries_conversation_status_idx (conversation_id, status),
  CONSTRAINT deliveries_site_fk FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE CASCADE,
  CONSTRAINT deliveries_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operator_activity (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  operator_id BIGINT UNSIGNED NOT NULL,
  activity_type ENUM('login', 'claim', 'release', 'reply', 'note', 'logout', 'training') NOT NULL,
  conversation_id BIGINT UNSIGNED NULL,
  site_id BIGINT UNSIGNED NULL,
  metadata_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY activity_operator_created_idx (operator_id, created_at),
  KEY activity_site_created_idx (site_id, created_at),
  CONSTRAINT activity_operator_fk FOREIGN KEY (operator_id) REFERENCES operators (id) ON DELETE CASCADE,
  CONSTRAINT activity_conversation_fk FOREIGN KEY (conversation_id) REFERENCES conversations (id) ON DELETE SET NULL,
  CONSTRAINT activity_site_fk FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_operator_id BIGINT UNSIGNED NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id BIGINT UNSIGNED NULL,
  ip_address VARBINARY(16) NULL,
  metadata_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY audit_actor_created_idx (actor_operator_id, created_at),
  KEY audit_entity_idx (entity_type, entity_id),
  CONSTRAINT audit_actor_fk FOREIGN KEY (actor_operator_id) REFERENCES operators (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;