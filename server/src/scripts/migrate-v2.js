import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getDb, closeDb } from "../db/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function columnExists(db, table, column) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all();
  return rows.some((r) => r.name === column);
}

export function runMigrationsV2() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS chapter_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chapter_id INTEGER NOT NULL,
      version_no INTEGER NOT NULL,
      title TEXT,
      content TEXT,
      images TEXT,
      video_url TEXT,
      artifacts TEXT,
      figures TEXT,
      editor_note TEXT,
      created_by TEXT DEFAULT 'admin',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_chapter_versions_chapter ON chapter_versions(chapter_id);

    CREATE TABLE IF NOT EXISTS sensitive_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT NOT NULL UNIQUE,
      category TEXT DEFAULT '通用',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_sensitive_words_word ON sensitive_words(word);
  `);

  const chapterCols = [
    ["publish_at", "TEXT"],
    ["unpublish_at", "TEXT"],
    ["edit_count", "INTEGER DEFAULT 0"],
  ];
  chapterCols.forEach(([col, def]) => {
    if (!columnExists(db, "chapters", col)) {
      db.exec(`ALTER TABLE chapters ADD COLUMN ${col} ${def}`);
      console.log(`已为 chapters 增加 ${col} 字段`);
    }
  });

  const commentCols = [
    ["sensitive_hits", "TEXT"],
    ["flagged", "INTEGER DEFAULT 0"],
  ];
  commentCols.forEach(([col, def]) => {
    if (!columnExists(db, "comments", col)) {
      db.exec(`ALTER TABLE comments ADD COLUMN ${col} ${def}`);
      console.log(`已为 comments 增加 ${col} 字段`);
    }
  });

  const defaultWords = [
    ["广告推广", "广告"],
    ["加微信", "广告"],
    ["代开发票", "广告"],
    ["刷单", "广告"],
    ["兼职日结", "广告"],
    ["色情", "违规"],
    ["赌博", "违规"],
    ["博彩", "违规"],
    ["反动", "违规"],
    ["辱骂", "违规"],
    ["傻逼", "辱骂"],
    ["垃圾", "辱骂"],
  ];
  const insertWord = db.prepare(
    "INSERT OR IGNORE INTO sensitive_words (word, category) VALUES (?, ?)",
  );
  let inserted = 0;
  defaultWords.forEach(([word, category]) => {
    const r = insertWord.run(word, category);
    inserted += r.changes;
  });
  if (inserted > 0) {
    console.log(`已写入 ${inserted} 条默认敏感词`);
  }

  return { ok: true };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  const dataDir = path.join(__dirname, "../../data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  runMigrationsV2();
  closeDb();
  console.log("\n内容增强迁移（v2）完成！");
}
