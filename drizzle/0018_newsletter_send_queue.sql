-- RIFAD-015B-A durable send queue + webhook dedup (additive)

CREATE TABLE IF NOT EXISTS newsletter_send_jobs (
  id varchar(64) PRIMARY KEY,
  campaign_id varchar(64) NOT NULL,
  email varchar(190) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'pending',
  attempt_no integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL,
  claimed_at timestamptz,
  claimed_by varchar(64),
  idempotency_key varchar(128) NOT NULL,
  last_error varchar(128),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_send_jobs_idempotency_idx ON newsletter_send_jobs (idempotency_key);
CREATE INDEX IF NOT EXISTS newsletter_send_jobs_poll_idx ON newsletter_send_jobs (status, next_attempt_at);

CREATE TABLE IF NOT EXISTS newsletter_webhook_events (
  id varchar(64) PRIMARY KEY,
  provider varchar(32) NOT NULL,
  event_type varchar(32) NOT NULL,
  message_id varchar(128),
  email varchar(190),
  payload_hash varchar(64) NOT NULL,
  recorded_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_webhook_payload_hash_idx ON newsletter_webhook_events (payload_hash);