import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = resolve(process.env.FORGE_DATA_DIR ?? ".forge-data");
mkdirSync(root, { recursive: true });
const db = new DatabaseSync(join(root, "app-storage.sqlite"));
db.exec(`
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS app_storage (
    project_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (project_id, key)
  );
`);

export const STORAGE_KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}$/;
export const STORAGE_VALUE_BYTES = 64 * 1024;
const MAX_KEYS_PER_PROJECT = 32;
const read = db.prepare("SELECT value FROM app_storage WHERE project_id = ? AND key = ?");
const count = db.prepare("SELECT count(*) AS total FROM app_storage WHERE project_id = ?");
const write = db.prepare(`
  INSERT INTO app_storage (project_id, key, value) VALUES (?, ?, ?)
  ON CONFLICT(project_id, key) DO UPDATE SET value = excluded.value
`);

export function readAppStorage(projectId: string, key: string): unknown {
  const row = read.get(projectId, key);
  return row ? JSON.parse(String(row.value)) : null;
}

export function writeAppStorage(projectId: string, key: string, value: string) {
  // 项目 ID 固定存储范围，版本切换只替换预览代码。
  if (!read.get(projectId, key) && Number(count.get(projectId)?.total) >= MAX_KEYS_PER_PROJECT) return false;
  write.run(projectId, key, value);
  return true;
}
