CREATE TABLE IF NOT EXISTS notes_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  relative_path TEXT NOT NULL UNIQUE,
  format TEXT NOT NULL,
  template TEXT NOT NULL DEFAULT 'blank',
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
  is_export INTEGER NOT NULL DEFAULT 0 CHECK (is_export IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notes_documents_recent
  ON notes_documents (is_export, is_pinned DESC, is_favorite DESC, updated_at DESC);
