CREATE TABLE IF NOT EXISTS line_webhook_dedup (
  event_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
