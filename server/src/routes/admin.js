import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { getDb } from "../db/index.js";
import {
  jsonResponse,
  errorResponse,
  parseJsonField,
  sanitizeHtml,
  createChapterVersion,
} from "../utils/helpers.js";

const router = Router();
const db = getDb();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, "../../data/uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || "";
      cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new Error("仅支持图片文件"));
  },
});

router.get("/stats", (req, res) => {
  try {
    const totalStorylines = db
      .prepare("SELECT COUNT(*) as count FROM storylines")
      .get().count;
    const totalChapters = db
      .prepare("SELECT COUNT(*) as count FROM chapters")
      .get().count;
    const publishedChapters = db
      .prepare("SELECT COUNT(*) as count FROM chapters WHERE status = ?")
      .get("published").count;
    const totalArtifacts = db
      .prepare("SELECT COUNT(*) as count FROM artifacts")
      .get().count;
    const totalFigures = db
      .prepare("SELECT COUNT(*) as count FROM figures")
      .get().count;
    const totalViews =
      db.prepare("SELECT SUM(view_count) as count FROM chapters").get().count ||
      0;
    const totalFlowers =
      db.prepare("SELECT SUM(flower_count) as count FROM chapters").get()
        .count || 0;
    const totalComments = db
      .prepare("SELECT COUNT(*) as count FROM comments")
      .get().count;
    const pendingComments = db
      .prepare("SELECT COUNT(*) as count FROM comments WHERE status = ?")
      .get("pending").count;
    const approvedComments = db
      .prepare("SELECT COUNT(*) as count FROM comments WHERE status = ?")
      .get("approved").count;

    const topChapters = db
      .prepare(
        `
      SELECT c.id, c.title, c.date, c.view_count, c.flower_count, c.comment_count, s.title as storyline_title
      FROM chapters c
      INNER JOIN storylines s ON c.storyline_id = s.id
      WHERE c.status = 'published'
      ORDER BY c.view_count DESC
      LIMIT 10
    `,
      )
      .all();

    const topArtifacts = db
      .prepare(
        `
      SELECT id, name, view_count, category
      FROM artifacts
      ORDER BY view_count DESC
      LIMIT 10
    `,
      )
      .all();

    const topFigures = db
      .prepare(
        `
      SELECT id, name, view_count, role
      FROM figures
      ORDER BY view_count DESC
      LIMIT 10
    `,
      )
      .all();

    const chapterStats = db
      .prepare(
        `
      SELECT 
        s.id as storyline_id,
        s.title as storyline_title,
        COUNT(c.id) as chapter_count,
        SUM(c.view_count) as total_views,
        SUM(c.flower_count) as total_flowers,
        SUM(c.comment_count) as total_comments
      FROM storylines s
      LEFT JOIN chapters c ON s.id = c.storyline_id
      GROUP BY s.id
      ORDER BY total_views DESC
    `,
      )
      .all();

    const dailyViews = db
      .prepare(
        `
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as count
      FROM views
      WHERE created_at >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `,
      )
      .all();

    const totalFavorites = db
      .prepare("SELECT COUNT(*) as count FROM favorites")
      .get().count;
    const totalFootprints = db
      .prepare("SELECT COUNT(*) as count FROM footprints")
      .get().count;
    const totalSearches = db
      .prepare("SELECT COUNT(*) as count FROM search_logs")
      .get().count;
    const totalFigureRelations = db
      .prepare("SELECT COUNT(*) as count FROM figure_relations")
      .get().count;

    const hotKeywords = db
      .prepare(
        `
      SELECT keyword, COUNT(*) as count, MAX(created_at) as last_searched
      FROM search_logs
      WHERE keyword IS NOT NULL AND keyword != ''
      GROUP BY keyword
      ORDER BY count DESC
      LIMIT 20
    `,
      )
      .all();

    const favoriteChapters = db
      .prepare(
        `
      SELECT c.id, c.title, s.title as storyline_title, COUNT(f.id) as favorite_count
      FROM favorites f
      INNER JOIN chapters c ON f.target_id = c.id AND f.target_type = 'chapter'
      LEFT JOIN storylines s ON c.storyline_id = s.id
      GROUP BY c.id
      ORDER BY favorite_count DESC
      LIMIT 10
    `,
      )
      .all();

    const favoriteFigures = db
      .prepare(
        `
      SELECT fg.id, fg.name, fg.role, COUNT(f.id) as favorite_count
      FROM favorites f
      INNER JOIN figures fg ON f.target_id = fg.id AND f.target_type = 'figure'
      GROUP BY fg.id
      ORDER BY favorite_count DESC
      LIMIT 10
    `,
      )
      .all();

    const chapterEditStats = db
      .prepare(
        `
      SELECT id, title, edit_count, updated_at
      FROM chapters
      ORDER BY edit_count DESC, updated_at DESC
      LIMIT 10
    `,
      )
      .all();

    const totalChapterEdits = db
      .prepare("SELECT COALESCE(SUM(edit_count),0) as c FROM chapters")
      .get().c;

    const oldestPending = db
      .prepare(
        "SELECT created_at FROM comments WHERE status='pending' ORDER BY created_at ASC LIMIT 1",
      )
      .get();
    let oldestPendingDays = 0;
    if (oldestPending && oldestPending.created_at) {
      const ts = new Date(
        oldestPending.created_at.replace(" ", "T") + "Z",
      ).getTime();
      if (!isNaN(ts)) {
        oldestPendingDays = Math.max(
          0,
          Math.floor((Date.now() - ts) / 86400000),
        );
      }
    }

    jsonResponse(res, {
      overview: {
        totalStorylines,
        totalChapters,
        publishedChapters,
        totalArtifacts,
        totalFigures,
        totalViews,
        totalFlowers,
        totalComments,
        pendingComments,
        approvedComments,
        totalFavorites,
        totalFootprints,
        totalSearches,
        totalFigureRelations,
        totalChapterEdits,
      },
      topChapters,
      topArtifacts,
      topFigures,
      chapterStats,
      dailyViews,
      hotKeywords,
      favoriteChapters,
      favoriteFigures,
      chapterEditStats,
      pendingBacklog: {
        count: pendingComments,
        oldestDays: oldestPendingDays,
      },
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/storylines", (req, res) => {
  try {
    const rows = db
      .prepare(
        `
      SELECT s.*, 
        (SELECT COUNT(*) FROM chapters c WHERE c.storyline_id = s.id) as chapter_count
      FROM storylines s
      ORDER BY s.sort_order ASC, s.created_at DESC
    `,
      )
      .all();

    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/storylines", (req, res) => {
  try {
    const { title, description, coverImage, sortOrder, status } = req.body;

    if (!title) {
      return errorResponse(res, "标题不能为空", 400);
    }

    const stmt = db.prepare(`
      INSERT INTO storylines (title, description, cover_image, sort_order, status, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    const result = stmt.run(
      title,
      description || "",
      coverImage || "",
      sortOrder || 0,
      status || "draft",
    );

    jsonResponse(res, { id: result.lastInsertRowid, message: "创建成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.put("/storylines/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, coverImage, sortOrder, status } = req.body;

    const storyline = db
      .prepare("SELECT id FROM storylines WHERE id = ?")
      .get(id);
    if (!storyline) {
      return errorResponse(res, "故事线不存在", 404);
    }

    const stmt = db.prepare(`
      UPDATE storylines SET 
        title = ?, description = ?, cover_image = ?, sort_order = ?, status = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      title,
      description || "",
      coverImage || "",
      sortOrder || 0,
      status || "draft",
      id,
    );

    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/storylines/:id", (req, res) => {
  try {
    const { id } = req.params;

    db.exec("BEGIN TRANSACTION");
    db.prepare("DELETE FROM storylines WHERE id = ?").run(id);
    db.exec("COMMIT");

    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.get("/chapters", (req, res) => {
  try {
    const { storylineId, status } = req.query;

    let whereClause = "WHERE 1=1";
    const params = [];

    if (storylineId) {
      whereClause += " AND c.storyline_id = ?";
      params.push(storylineId);
    }

    if (status) {
      whereClause += " AND c.status = ?";
      params.push(status);
    }

    const rows = db
      .prepare(
        `
      SELECT c.*, s.title as storyline_title
      FROM chapters c
      INNER JOIN storylines s ON c.storyline_id = s.id
      ${whereClause}
      ORDER BY c.storyline_id ASC, c.sort_order ASC
    `,
      )
      .all(...params);

    const chapters = rows.map((row) => ({
      ...row,
      images: parseJsonField(row.images),
    }));

    jsonResponse(res, chapters);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/chapters/:id", (req, res) => {
  try {
    const { id } = req.params;

    const row = db
      .prepare(
        `
      SELECT c.*, s.title as storyline_title
      FROM chapters c
      LEFT JOIN storylines s ON c.storyline_id = s.id
      WHERE c.id = ?
    `,
      )
      .get(id);

    if (!row) {
      return errorResponse(res, "章节不存在", 404);
    }

    const artifacts = db
      .prepare(
        `
      SELECT a.id, a.name
      FROM artifacts a
      INNER JOIN chapter_artifacts ca ON a.id = ca.artifact_id
      WHERE ca.chapter_id = ?
    `,
      )
      .all(id);

    const figures = db
      .prepare(
        `
      SELECT f.id, f.name
      FROM figures f
      INNER JOIN chapter_figures cf ON f.id = cf.figure_id
      WHERE cf.chapter_id = ?
    `,
      )
      .all(id);

    jsonResponse(res, {
      ...row,
      images: parseJsonField(row.images),
      artifacts: artifacts.map((a) => a.id),
      figures: figures.map((f) => f.id),
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/chapters", (req, res) => {
  try {
    const {
      storylineId,
      title,
      date,
      content,
      images,
      videoUrl,
      sortOrder,
      status,
      publishAt,
      unpublishAt,
      artifacts = [],
      figures = [],
      editorNote = "",
    } = req.body;

    if (!storylineId || !title || !date) {
      return errorResponse(res, "故事线ID、标题、日期不能为空", 400);
    }

    const storyline = db
      .prepare("SELECT id FROM storylines WHERE id = ?")
      .get(storylineId);
    if (!storyline) {
      return errorResponse(res, "故事线不存在", 404);
    }

    db.exec("BEGIN TRANSACTION");

    const stmt = db.prepare(`
      INSERT INTO chapters (storyline_id, title, date, content, images, video_url, sort_order, status, publish_at, unpublish_at, edit_count, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)
    `);
    const result = stmt.run(
      storylineId,
      title,
      date,
      sanitizeHtml(content || ""),
      JSON.stringify(images || []),
      videoUrl || "",
      sortOrder || 0,
      status || "draft",
      publishAt || null,
      unpublishAt || null,
    );

    const chapterId = result.lastInsertRowid;

    const insertArtStmt = db.prepare(
      "INSERT OR IGNORE INTO chapter_artifacts (chapter_id, artifact_id) VALUES (?, ?)",
    );
    artifacts.forEach((artId) => insertArtStmt.run(chapterId, artId));

    const insertFigStmt = db.prepare(
      "INSERT OR IGNORE INTO chapter_figures (chapter_id, figure_id) VALUES (?, ?)",
    );
    figures.forEach((figId) => insertFigStmt.run(chapterId, figId));

    createChapterVersion(chapterId, editorNote || "初始版本");

    db.exec("COMMIT");

    jsonResponse(res, { id: chapterId, message: "创建成功" }, 201);
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.put("/chapters/:id", (req, res) => {
  try {
    const { id } = req.params;
    const {
      storylineId,
      title,
      date,
      content,
      images,
      videoUrl,
      sortOrder,
      status,
      publishAt,
      unpublishAt,
      artifacts = [],
      figures = [],
      editorNote = "",
    } = req.body;

    const chapter = db.prepare("SELECT id FROM chapters WHERE id = ?").get(id);
    if (!chapter) {
      return errorResponse(res, "章节不存在", 404);
    }

    db.exec("BEGIN TRANSACTION");

    const stmt = db.prepare(`
      UPDATE chapters SET 
        storyline_id = ?, title = ?, date = ?, content = ?, images = ?, video_url = ?,
        sort_order = ?, status = ?, publish_at = ?, unpublish_at = ?,
        edit_count = edit_count + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      storylineId,
      title,
      date,
      sanitizeHtml(content || ""),
      JSON.stringify(images || []),
      videoUrl || "",
      sortOrder || 0,
      status || "draft",
      publishAt || null,
      unpublishAt || null,
      id,
    );

    db.prepare("DELETE FROM chapter_artifacts WHERE chapter_id = ?").run(id);
    const insertArtStmt = db.prepare(
      "INSERT OR IGNORE INTO chapter_artifacts (chapter_id, artifact_id) VALUES (?, ?)",
    );
    artifacts.forEach((artId) => insertArtStmt.run(id, artId));

    db.prepare("DELETE FROM chapter_figures WHERE chapter_id = ?").run(id);
    const insertFigStmt = db.prepare(
      "INSERT OR IGNORE INTO chapter_figures (chapter_id, figure_id) VALUES (?, ?)",
    );
    figures.forEach((figId) => insertFigStmt.run(id, figId));

    createChapterVersion(id, editorNote);

    db.exec("COMMIT");

    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.patch("/chapters/:id/schedule", (req, res) => {
  try {
    const { id } = req.params;
    const { publishAt, unpublishAt } = req.body;

    const chapter = db.prepare("SELECT id FROM chapters WHERE id = ?").get(id);
    if (!chapter) {
      return errorResponse(res, "章节不存在", 404);
    }

    db.prepare(
      "UPDATE chapters SET publish_at = ?, unpublish_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(publishAt || null, unpublishAt || null, id);

    jsonResponse(res, {
      message: "定时设置已保存",
      publishAt: publishAt || null,
      unpublishAt: unpublishAt || null,
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/chapters/:id/versions", (req, res) => {
  try {
    const { id } = req.params;
    const rows = db
      .prepare(
        `
      SELECT id, chapter_id, version_no, title, editor_note, created_by, created_at
      FROM chapter_versions WHERE chapter_id = ? ORDER BY version_no DESC
    `,
      )
      .all(id);
    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/chapters/:id/versions/:versionId", (req, res) => {
  try {
    const { id, versionId } = req.params;
    const row = db
      .prepare("SELECT * FROM chapter_versions WHERE id = ? AND chapter_id = ?")
      .get(versionId, id);
    if (!row) {
      return errorResponse(res, "版本不存在", 404);
    }
    jsonResponse(res, {
      ...row,
      images: parseJsonField(row.images),
      artifacts: parseJsonField(row.artifacts),
      figures: parseJsonField(row.figures),
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/chapters/:id/versions/:versionId/rollback", (req, res) => {
  try {
    const { id, versionId } = req.params;
    const v = db
      .prepare("SELECT * FROM chapter_versions WHERE id = ? AND chapter_id = ?")
      .get(versionId, id);
    if (!v) {
      return errorResponse(res, "版本不存在", 404);
    }

    db.exec("BEGIN TRANSACTION");
    db.prepare(
      `UPDATE chapters SET title = ?, content = ?, images = ?, video_url = ?, updated_at = CURRENT_TIMESTAMP, edit_count = edit_count + 1 WHERE id = ?`,
    ).run(v.title, v.content, v.images, v.video_url, id);

    db.prepare("DELETE FROM chapter_artifacts WHERE chapter_id = ?").run(id);
    db.prepare("DELETE FROM chapter_figures WHERE chapter_id = ?").run(id);
    const arts = parseJsonField(v.artifacts);
    const figs = parseJsonField(v.figures);
    const insArt = db.prepare(
      "INSERT OR IGNORE INTO chapter_artifacts (chapter_id, artifact_id) VALUES (?, ?)",
    );
    arts.forEach((a) => insArt.run(id, a));
    const insFig = db.prepare(
      "INSERT OR IGNORE INTO chapter_figures (chapter_id, figure_id) VALUES (?, ?)",
    );
    figs.forEach((f) => insFig.run(id, f));

    createChapterVersion(id, `回退到版本 v${v.version_no}`);
    db.exec("COMMIT");

    jsonResponse(res, { message: "已回退到该版本" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.delete("/chapters/:id/versions/:versionId", (req, res) => {
  try {
    const { id, versionId } = req.params;
    db.prepare(
      "DELETE FROM chapter_versions WHERE id = ? AND chapter_id = ?",
    ).run(versionId, id);
    jsonResponse(res, { message: "版本已删除" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.patch("/chapters/:id/status", (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["draft", "published", "archived"].includes(status)) {
      return errorResponse(res, "无效的状态值", 400);
    }

    const chapter = db.prepare("SELECT id FROM chapters WHERE id = ?").get(id);
    if (!chapter) {
      return errorResponse(res, "章节不存在", 404);
    }

    db.prepare(
      "UPDATE chapters SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(status, id);

    jsonResponse(res, { message: "状态更新成功", status });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/chapters/:id", (req, res) => {
  try {
    const { id } = req.params;

    db.exec("BEGIN TRANSACTION");
    db.prepare("DELETE FROM chapters WHERE id = ?").run(id);
    db.exec("COMMIT");

    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.get("/comments", (req, res) => {
  try {
    const { status, chapterId, flagged, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    let whereClause = "WHERE 1=1";
    const params = [];

    if (status) {
      whereClause += " AND c.status = ?";
      params.push(status);
    }

    if (chapterId) {
      whereClause += " AND c.chapter_id = ?";
      params.push(chapterId);
    }

    if (flagged === "1" || flagged === 1) {
      whereClause += " AND c.flagged = 1";
    }

    const total = db
      .prepare(
        `
      SELECT COUNT(*) as count FROM comments c ${whereClause}
    `,
      )
      .get(...params).count;

    const rows = db
      .prepare(
        `
      SELECT c.*, ch.title as chapter_title
      FROM comments c
      INNER JOIN chapters ch ON c.chapter_id = ch.id
      ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT ? OFFSET ?
    `,
      )
      .all(...params, parseInt(pageSize), offset);

    const list = rows.map((r) => ({
      ...r,
      sensitive_hits: parseJsonField(r.sensitive_hits),
    }));

    jsonResponse(res, {
      list,
      total,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/comments/batch", (req, res) => {
  try {
    const { ids = [], action } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return errorResponse(res, "请选择需要处理的留言", 400);
    }
    if (!["approve", "reject"].includes(action)) {
      return errorResponse(res, "无效的操作类型", 400);
    }
    const status = action === "approve" ? "approved" : "rejected";
    const placeholders = ids.map(() => "?").join(",");
    const info = db
      .prepare(`UPDATE comments SET status = ? WHERE id IN (${placeholders})`)
      .run(status, ...ids);
    jsonResponse(res, {
      message: `已${action === "approve" ? "通过" : "拒绝"} ${info.changes} 条留言`,
      count: info.changes,
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.patch("/comments/:id/approve", (req, res) => {
  try {
    const { id } = req.params;

    const comment = db
      .prepare("SELECT id, status FROM comments WHERE id = ?")
      .get(id);
    if (!comment) {
      return errorResponse(res, "留言不存在", 404);
    }

    db.prepare("UPDATE comments SET status = 'approved' WHERE id = ?").run(id);

    jsonResponse(res, { message: "审核通过" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.patch("/comments/:id/reject", (req, res) => {
  try {
    const { id } = req.params;

    const comment = db
      .prepare("SELECT id, status FROM comments WHERE id = ?")
      .get(id);
    if (!comment) {
      return errorResponse(res, "留言不存在", 404);
    }

    db.prepare("UPDATE comments SET status = 'rejected' WHERE id = ?").run(id);

    jsonResponse(res, { message: "已拒绝" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/comments/:id", (req, res) => {
  try {
    const { id } = req.params;

    db.prepare("DELETE FROM comments WHERE id = ?").run(id);

    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/artifacts", (req, res) => {
  try {
    const rows = db
      .prepare("SELECT * FROM artifacts ORDER BY created_at DESC")
      .all();
    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/artifacts", (req, res) => {
  try {
    const { name, description, image, category, era } = req.body;

    if (!name) {
      return errorResponse(res, "名称不能为空", 400);
    }

    const stmt = db.prepare(`
      INSERT INTO artifacts (name, description, image, category, era, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    const result = stmt.run(
      name,
      description || "",
      image || "",
      category || "",
      era || "",
    );

    jsonResponse(res, { id: result.lastInsertRowid, message: "创建成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.put("/artifacts/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, image, category, era } = req.body;

    const artifact = db
      .prepare("SELECT id FROM artifacts WHERE id = ?")
      .get(id);
    if (!artifact) {
      return errorResponse(res, "文物不存在", 404);
    }

    const stmt = db.prepare(`
      UPDATE artifacts SET 
        name = ?, description = ?, image = ?, category = ?, era = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      name,
      description || "",
      image || "",
      category || "",
      era || "",
      id,
    );

    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/artifacts/:id", (req, res) => {
  try {
    const { id } = req.params;

    db.exec("BEGIN TRANSACTION");
    db.prepare("DELETE FROM artifacts WHERE id = ?").run(id);
    db.exec("COMMIT");

    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

router.get("/figures", (req, res) => {
  try {
    const rows = db
      .prepare("SELECT * FROM figures ORDER BY created_at DESC")
      .all();
    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/figures", (req, res) => {
  try {
    const { name, birthDate, deathDate, description, portrait, role } =
      req.body;

    if (!name) {
      return errorResponse(res, "名称不能为空", 400);
    }

    const stmt = db.prepare(`
      INSERT INTO figures (name, birth_date, death_date, description, portrait, role, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `);
    const result = stmt.run(
      name,
      birthDate || "",
      deathDate || "",
      description || "",
      portrait || "",
      role || "",
    );

    jsonResponse(res, { id: result.lastInsertRowid, message: "创建成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.put("/figures/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { name, birthDate, deathDate, description, portrait, role } =
      req.body;

    const figure = db.prepare("SELECT id FROM figures WHERE id = ?").get(id);
    if (!figure) {
      return errorResponse(res, "人物不存在", 404);
    }

    const stmt = db.prepare(`
      UPDATE figures SET 
        name = ?, birth_date = ?, death_date = ?, description = ?, portrait = ?, role = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(
      name,
      birthDate || "",
      deathDate || "",
      description || "",
      portrait || "",
      role || "",
      id,
    );

    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/figures/:id", (req, res) => {
  try {
    const { id } = req.params;

    db.exec("BEGIN TRANSACTION");
    db.prepare("DELETE FROM figures WHERE id = ?").run(id);
    db.exec("COMMIT");

    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    db.exec("ROLLBACK");
    errorResponse(res, err.message);
  }
});

// ============ 人物关系管理 ============

router.get("/figure-relations", (req, res) => {
  try {
    const rows = db
      .prepare(
        `
      SELECT fr.id, fr.figure_id_a, fr.figure_id_b, fr.relation_type, fr.description, fr.created_at,
        fa.name as figure_a_name, fa.role as figure_a_role,
        fb.name as figure_b_name, fb.role as figure_b_role
      FROM figure_relations fr
      INNER JOIN figures fa ON fr.figure_id_a = fa.id
      INNER JOIN figures fb ON fr.figure_id_b = fb.id
      ORDER BY fr.relation_type ASC, fr.created_at DESC
    `,
      )
      .all();
    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/figure-relations", (req, res) => {
  try {
    const { figureIdA, figureIdB, relationType, description } = req.body;

    if (!figureIdA || !figureIdB || !relationType) {
      return errorResponse(res, "人物A、人物B、关系类型不能为空", 400);
    }
    if (figureIdA === figureIdB) {
      return errorResponse(res, "不能与自己建立关系", 400);
    }

    const a = parseInt(figureIdA);
    const b = parseInt(figureIdB);
    const [idA, idB] = a <= b ? [a, b] : [b, a];

    const fa = db.prepare("SELECT id FROM figures WHERE id = ?").get(idA);
    const fb = db.prepare("SELECT id FROM figures WHERE id = ?").get(idB);
    if (!fa || !fb) {
      return errorResponse(res, "人物不存在", 404);
    }

    const exists = db
      .prepare(
        "SELECT id FROM figure_relations WHERE figure_id_a = ? AND figure_id_b = ?",
      )
      .get(idA, idB);
    if (exists) {
      return errorResponse(res, "该人物关系已存在", 400);
    }

    const result = db
      .prepare(
        `INSERT INTO figure_relations (figure_id_a, figure_id_b, relation_type, description, created_at)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      )
      .run(idA, idB, relationType, description || "");

    jsonResponse(res, { id: result.lastInsertRowid, message: "创建成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.put("/figure-relations/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { figureIdA, figureIdB, relationType, description } = req.body;

    const rel = db
      .prepare("SELECT id FROM figure_relations WHERE id = ?")
      .get(id);
    if (!rel) {
      return errorResponse(res, "人物关系不存在", 404);
    }

    if (!figureIdA || !figureIdB || !relationType) {
      return errorResponse(res, "人物A、人物B、关系类型不能为空", 400);
    }

    const a = parseInt(figureIdA);
    const b = parseInt(figureIdB);
    const [idA, idB] = a <= b ? [a, b] : [b, a];

    const dup = db
      .prepare(
        "SELECT id FROM figure_relations WHERE figure_id_a = ? AND figure_id_b = ? AND id != ?",
      )
      .get(idA, idB, id);
    if (dup) {
      return errorResponse(res, "该人物关系已存在", 400);
    }

    db.prepare(
      `UPDATE figure_relations SET figure_id_a = ?, figure_id_b = ?, relation_type = ?, description = ? WHERE id = ?`,
    ).run(idA, idB, relationType, description || "", id);

    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/figure-relations/:id", (req, res) => {
  try {
    const { id } = req.params;
    db.prepare("DELETE FROM figure_relations WHERE id = ?").run(id);
    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// ============ 敏感词库管理 ============

router.get("/sensitive-words", (req, res) => {
  try {
    const rows = db
      .prepare(
        "SELECT * FROM sensitive_words ORDER BY category ASC, created_at DESC",
      )
      .all();
    jsonResponse(res, rows);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/sensitive-words", (req, res) => {
  try {
    const { word, category } = req.body;
    if (!word || !word.trim()) {
      return errorResponse(res, "敏感词不能为空", 400);
    }
    const result = db
      .prepare(
        "INSERT OR IGNORE INTO sensitive_words (word, category) VALUES (?, ?)",
      )
      .run(word.trim(), category || "通用");
    if (result.changes === 0) {
      return errorResponse(res, "该敏感词已存在", 400);
    }
    jsonResponse(res, { id: result.lastInsertRowid, message: "添加成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.put("/sensitive-words/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { word, category } = req.body;
    if (!word || !word.trim()) {
      return errorResponse(res, "敏感词不能为空", 400);
    }
    db.prepare(
      "UPDATE sensitive_words SET word = ?, category = ? WHERE id = ?",
    ).run(word.trim(), category || "通用", id);
    jsonResponse(res, { message: "更新成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.delete("/sensitive-words/:id", (req, res) => {
  try {
    const { id } = req.params;
    db.prepare("DELETE FROM sensitive_words WHERE id = ?").run(id);
    jsonResponse(res, { message: "删除成功" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// ============ 富文本图片上传 ============

router.post("/upload", upload.single("file"), (req, res) => {
  try {
    if (!req.file) {
      return errorResponse(res, "未接收到文件", 400);
    }
    const url = `/api/uploads/${req.file.filename}`;
    jsonResponse(res, { url, filename: req.file.filename });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

export default router;
