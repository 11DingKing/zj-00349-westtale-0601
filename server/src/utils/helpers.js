import { getDb } from "../db/index.js";

export function jsonResponse(res, data, status = 200) {
  res.status(status).json({
    code: 0,
    message: "success",
    data,
  });
}

export function errorResponse(res, message, status = 500) {
  res.status(status).json({
    code: 1,
    message,
    data: null,
  });
}

export function parseJsonField(value) {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch (e) {
    return [];
  }
}

export function generateVisitorId() {
  return (
    "visitor_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9)
  );
}

export function incrementViewCount(targetType, targetId) {
  const db = getDb();

  db.exec("BEGIN TRANSACTION");

  try {
    const stmt = db.prepare(
      "INSERT INTO views (target_type, target_id, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
    );
    stmt.run(targetType, targetId);

    if (targetType === "chapter") {
      db.prepare(
        "UPDATE chapters SET view_count = view_count + 1 WHERE id = ?",
      ).run(targetId);
    } else if (targetType === "artifact") {
      db.prepare(
        "UPDATE artifacts SET view_count = view_count + 1 WHERE id = ?",
      ).run(targetId);
    } else if (targetType === "figure") {
      db.prepare(
        "UPDATE figures SET view_count = view_count + 1 WHERE id = ?",
      ).run(targetId);
    }

    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function getVisitorIdFromRequest(req) {
  return (
    req.headers["x-visitor-id"] ||
    req.query.visitorId ||
    req.query.visitor_id ||
    null
  );
}

export function recordFootprint(visitorId, chapterId) {
  if (!visitorId || !chapterId) return;
  const db = getDb();
  try {
    db.prepare(
      `INSERT INTO footprints (visitor_id, chapter_id, viewed_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(visitor_id, chapter_id)
       DO UPDATE SET viewed_at = CURRENT_TIMESTAMP`,
    ).run(visitorId, chapterId);
  } catch (e) {
    // 足迹记录失败不应阻断主流程
  }
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

export function nowDateTimeStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function sanitizeHtml(html) {
  if (!html) return "";
  let s = String(html);
  s = s.replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, "");
  s = s.replace(/<\s*style[\s\S]*?<\s*\/\s*style\s*>/gi, "");
  s = s.replace(/<\s*iframe[\s\S]*?<\s*\/\s*iframe\s*>/gi, "");
  s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(/javascript\s*:/gi, "");
  return s;
}

export function getAllSensitiveWords() {
  const db = getDb();
  try {
    return db
      .prepare("SELECT word FROM sensitive_words")
      .all()
      .map((r) => r.word);
  } catch (e) {
    return [];
  }
}

export function findSensitiveWords(text, words) {
  if (!text || !words || !words.length) return [];
  const lower = String(text).toLowerCase();
  const hits = [];
  for (const w of words) {
    if (!w) continue;
    if (lower.includes(String(w).toLowerCase())) hits.push(w);
  }
  return Array.from(new Set(hits));
}

export function createChapterVersion(chapterId, editorNote = "") {
  const db = getDb();
  const ch = db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId);
  if (!ch) return null;
  const arts = db
    .prepare("SELECT artifact_id FROM chapter_artifacts WHERE chapter_id = ?")
    .all(chapterId)
    .map((r) => r.artifact_id);
  const figs = db
    .prepare("SELECT figure_id FROM chapter_figures WHERE chapter_id = ?")
    .all(chapterId)
    .map((r) => r.figure_id);
  const maxNo = db
    .prepare(
      "SELECT COALESCE(MAX(version_no),0) as m FROM chapter_versions WHERE chapter_id = ?",
    )
    .get(chapterId).m;
  const result = db
    .prepare(
      `INSERT INTO chapter_versions (chapter_id, version_no, title, content, images, video_url, artifacts, figures, editor_note, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    )
    .run(
      chapterId,
      maxNo + 1,
      ch.title || "",
      ch.content || "",
      ch.images || "",
      ch.video_url || "",
      JSON.stringify(arts),
      JSON.stringify(figs),
      editorNote || "",
      "admin",
    );
  return result.lastInsertRowid;
}

export function runScheduledTasks() {
  const db = getDb();
  const now = nowDateTimeStr();
  const toPublish = db
    .prepare(
      `SELECT id, title FROM chapters WHERE publish_at IS NOT NULL AND publish_at != '' AND publish_at <= ? AND status != 'published'`,
    )
    .all(now);
  const toUnpublish = db
    .prepare(
      `SELECT id, title FROM chapters WHERE unpublish_at IS NOT NULL AND unpublish_at != '' AND unpublish_at <= ? AND status != 'draft'`,
    )
    .all(now);

  db.exec("BEGIN TRANSACTION");
  try {
    toPublish.forEach((c) =>
      db
        .prepare(
          "UPDATE chapters SET status='published', publish_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?",
        )
        .run(c.id),
    );
    toUnpublish.forEach((c) =>
      db
        .prepare(
          "UPDATE chapters SET status='draft', unpublish_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=?",
        )
        .run(c.id),
    );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  if (toPublish.length || toUnpublish.length) {
    console.log(
      `[定时任务] 已上架 ${toPublish.length} 个章节，下架 ${toUnpublish.length} 个章节`,
    );
  }
  return {
    published: toPublish.length,
    unpublished: toUnpublish.length,
    checkedAt: now,
  };
}
