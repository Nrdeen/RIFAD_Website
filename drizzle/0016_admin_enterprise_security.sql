-- RIFAD-013B: enterprise admin security (staff RBAC, MFA metadata, audit)
CREATE TABLE IF NOT EXISTS admin_staff_assignments (
  user_id varchar(64) PRIMARY KEY,
  staff_role varchar(64) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'active',
  owner_protected boolean NOT NULL DEFAULT false,
  must_change_password boolean NOT NULL DEFAULT false,
  mfa_enabled boolean NOT NULL DEFAULT false,
  invited_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_staff_assignments_role_idx ON admin_staff_assignments (staff_role, status);

CREATE TABLE IF NOT EXISTS admin_mfa_secrets (
  user_id varchar(64) PRIMARY KEY,
  secret_hash varchar(255) NOT NULL,
  enabled_at timestamptz,
  last_totp_step bigint,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_mfa_recovery_codes (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL,
  code_hash varchar(255) NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_mfa_recovery_user_idx ON admin_mfa_recovery_codes (user_id, used_at);

CREATE TABLE IF NOT EXISTS admin_security_audit (
  id varchar(64) PRIMARY KEY,
  actor_user_id varchar(64),
  event_type varchar(96) NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_security_audit_created_idx ON admin_security_audit (created_at DESC);