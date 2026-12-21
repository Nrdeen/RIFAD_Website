-- RIFAD RIPP-31 Dynamic CMS (additive, idempotent). Creates tables only; seeds nothing,
-- so existing owner content can never be overwritten by applying this migration.

CREATE TABLE IF NOT EXISTS cms_documents (
  doc_key varchar(40) PRIMARY KEY,
  draft jsonb,
  draft_revision integer NOT NULL DEFAULT 0,
  draft_updated_at timestamptz,
  draft_updated_by jsonb,
  published jsonb,
  published_version integer NOT NULL DEFAULT 0,
  published_at timestamptz,
  published_by jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_revisions (
  id varchar(64) PRIMARY KEY,
  doc_key varchar(40) NOT NULL,
  version integer NOT NULL,
  payload jsonb NOT NULL,
  action varchar(32) NOT NULL,
  note varchar(500) NOT NULL DEFAULT '',
  schedule_id varchar(64),
  created_by jsonb,
  created_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS cms_revisions_doc_version_idx ON cms_revisions (doc_key, version);
CREATE UNIQUE INDEX IF NOT EXISTS cms_revisions_schedule_idx ON cms_revisions (schedule_id) WHERE schedule_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS cms_revisions_created_idx ON cms_revisions (doc_key, created_at DESC);

CREATE TABLE IF NOT EXISTS cms_schedules (
  id varchar(64) PRIMARY KEY,
  doc_key varchar(40) NOT NULL,
  payload jsonb NOT NULL,
  base_draft_revision integer NOT NULL DEFAULT 0,
  run_at timestamptz NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending',
  note varchar(500) NOT NULL DEFAULT '',
  created_by jsonb,
  created_at timestamptz NOT NULL,
  locked_by varchar(64),
  locked_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  last_error varchar(300),
  result_version integer,
  updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS cms_schedules_due_idx ON cms_schedules (status, run_at);

CREATE TABLE IF NOT EXISTS cms_media (
  id varchar(40) PRIMARY KEY,
  folder varchar(32) NOT NULL,
  original_name varchar(120) NOT NULL,
  mime varchar(40) NOT NULL,
  bytes integer NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  sha256 varchar(64) NOT NULL,
  storage_provider varchar(16) NOT NULL,
  bucket varchar(120),
  storage_key varchar(300) NOT NULL,
  variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  alt_ar varchar(300) NOT NULL DEFAULT '',
  alt_en varchar(300) NOT NULL DEFAULT '',
  title varchar(120) NOT NULL DEFAULT '',
  status varchar(16) NOT NULL DEFAULT 'active',
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by jsonb,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS cms_media_sha_idx ON cms_media (sha256);
CREATE INDEX IF NOT EXISTS cms_media_folder_idx ON cms_media (folder, status);

CREATE TABLE IF NOT EXISTS cms_audit_events (
  id varchar(64) PRIMARY KEY,
  actor_id varchar(64),
  actor_name varchar(120),
  action varchar(48) NOT NULL,
  doc_key varchar(40),
  target varchar(120),
  summary varchar(500) NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS cms_audit_created_idx ON cms_audit_events (created_at DESC);
