-- RIFAD owner/financial admin: commission settings versions + subscription plans

CREATE TABLE IF NOT EXISTS commission_settings_versions (
  id text PRIMARY KEY,
  effective_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_user_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  settings jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS commission_settings_versions_effective_idx
  ON commission_settings_versions (effective_at DESC);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id text PRIMARY KEY,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  description_ar text NOT NULL DEFAULT '',
  description_en text NOT NULL DEFAULT '',
  monthly_price_sar numeric(12,2) NOT NULL DEFAULT 0,
  annual_price_sar numeric(12,2) NOT NULL DEFAULT 0,
  annual_discount_percent integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  recommended boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  active_listings_limit integer,
  featured_credits_per_month integer NOT NULL DEFAULT 0,
  analytics_tier varchar(16) NOT NULL DEFAULT 'basic',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_plan_id text DEFAULT 'basic';