CREATE TABLE IF NOT EXISTS bptfo_knowledge (
  slug TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  topic TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  keywords TEXT NOT NULL,
  source_path TEXT NOT NULL,
  source_section TEXT NOT NULL,
  verified_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bptfo_knowledge_category ON bptfo_knowledge(category);
CREATE INDEX IF NOT EXISTS idx_bptfo_knowledge_topic ON bptfo_knowledge(topic);