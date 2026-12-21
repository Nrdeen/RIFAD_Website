-- Plan change history (append-only snapshots)

CREATE TABLE IF NOT EXISTS subscription_plan_revisions (
  id text PRIMARY KEY,
  plan_id text NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  actor_user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subscription_plan_revisions_plan_idx
  ON subscription_plan_revisions (plan_id, created_at DESC);