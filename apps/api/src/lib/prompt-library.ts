import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { builtInPrompts, type PromptTemplate } from "@forge/shared";

const root = resolve(process.env.FORGE_DATA_DIR ?? ".forge-data");
mkdirSync(root, { recursive: true });
const db = new DatabaseSync(join(root, "prompts.sqlite"));
db.exec(`
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS prompt_templates (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    prompt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);
const insert = db.prepare(
  "INSERT INTO prompt_templates (id, title, description, prompt) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
);
// 固定 ID 让启动时可重复播种，服务重启不会新增重复的示例。
for (const template of builtInPrompts) {
  insert.run(template.id, template.title, template.description, template.prompt);
}

// SQL 只拼接固定数量的占位符，示例 ID 始终作为参数传入。
const builtInOrder = builtInPrompts.map((_, index) => `WHEN ? THEN ${index}`).join(" ");

export function listPrompts() {
  return db.prepare(`
    SELECT id, title, description, prompt FROM prompt_templates
    ORDER BY CASE id ${builtInOrder} ELSE ${builtInPrompts.length} END, created_at DESC, rowid DESC
  `).all(...builtInPrompts.map(({ id }) => id)) as PromptTemplate[];
}

export function createPrompt(fields: Omit<PromptTemplate, "id">): PromptTemplate {
  const template = { id: crypto.randomUUID(), ...fields };
  insert.run(template.id, template.title, template.description, template.prompt);
  return template;
}
