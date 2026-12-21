-- RIFAD-015B newsletter & campaigns (additive)

ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS user_id varchar(64);
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS status varchar(32) NOT NULL DEFAULT 'pending';
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS consent_at timestamptz;
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS policy_version varchar(32);
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;
ALTER TABLE newsletter_subscribers ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE newsletter_subscribers
SET status = 'active',
    consent_at = subscribed_at,
    policy_version = 'legacy-v1',
    confirmed_at = subscribed_at,
    updated_at = subscribed_at
WHERE status = 'pending' AND confirmed_at IS NULL AND consent_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_email_lower_idx ON newsletter_subscribers (lower(email));

CREATE TABLE IF NOT EXISTS newsletter_consent_events (
  id varchar(64) PRIMARY KEY,
  email varchar(190) NOT NULL,
  user_id varchar(64),
  action varchar(32) NOT NULL,
  policy_version varchar(32) NOT NULL,
  source varchar(80),
  recorded_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS newsletter_action_tokens (
  token_hash varchar(128) PRIMARY KEY,
  email varchar(190) NOT NULL,
  purpose varchar(16) NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS newsletter_action_tokens_email_idx ON newsletter_action_tokens (email);

CREATE TABLE IF NOT EXISTS newsletter_templates (
  id varchar(64) PRIMARY KEY,
  name varchar(120) NOT NULL,
  locale varchar(8) NOT NULL DEFAULT 'ar',
  subject text NOT NULL,
  html_body text NOT NULL,
  text_body text NOT NULL,
  direction varchar(3) NOT NULL DEFAULT 'rtl',
  updated_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS newsletter_campaigns (
  id varchar(64) PRIMARY KEY,
  name varchar(160) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'draft',
  template_id varchar(64),
  subject_ar text NOT NULL,
  subject_en text NOT NULL,
  html_ar text NOT NULL,
  html_en text NOT NULL,
  text_ar text NOT NULL,
  text_en text NOT NULL,
  recipient_filter jsonb NOT NULL DEFAULT '{}',
  scheduled_at timestamptz,
  send_confirmed_at timestamptz,
  send_confirmed_by varchar(64),
  send_confirmed_version integer,
  created_by varchar(64),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  sent_at timestamptz
);

CREATE TABLE IF NOT EXISTS newsletter_delivery_attempts (
  id varchar(64) PRIMARY KEY,
  campaign_id varchar(64) NOT NULL,
  email varchar(190) NOT NULL,
  status varchar(24) NOT NULL,
  attempt_no integer NOT NULL DEFAULT 1,
  error_code varchar(64),
  idempotency_key varchar(128) NOT NULL,
  created_at timestamptz NOT NULL,
  completed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_delivery_idempotency_idx ON newsletter_delivery_attempts (idempotency_key);

CREATE TABLE IF NOT EXISTS newsletter_suppressions (
  email varchar(190) PRIMARY KEY,
  reason varchar(32) NOT NULL,
  recorded_at timestamptz NOT NULL
);