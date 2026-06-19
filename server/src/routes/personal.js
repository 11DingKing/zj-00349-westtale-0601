import { Router } from "express";
import { getDb } from "../db/index.js";
import {
  jsonResponse,
  errorResponse,
  getVisitorIdFromRequest,
} from "../utils/helpers.js";

const router = Router();
const db = getDb();

// ============ 检索：关键词 / 主题 / 时间段 ============

router.get("/search", (req, res) => {
  try {
    const { keyword, type = "all", theme, startDate, endDate } = req.query;

    const results = { storylines: [], chapters: [], total: 0 };

    // 章节检索条件
    const chapterConds = ["c.status = 'published'"];
    const chapterParams = [];
    if (keyword) {
      chapterConds.push("(c.title LIKE ? OR c.content LIKE ?)");
      chapterParams.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (theme) {
      chapterConds.push(
        "(',' || COALESCE(c.tags, '') || ',') LIKE '%,' || ? || ',%'",
      );
      chapterParams.push(theme);
    }
    if (startDate) {
      chapterConds.push("c.date >= ?");
      chapterParams.push(startDate);
    }
    if (endDate) {
      chapterConds.push("c.date <= ?");
      chapterParams.push(endDate);
    }

    // 故事线检索条件
    const storylineConds = ["s.status = 'published'"];
    const storylineParams = [];
    if (keyword) {
      storylineConds.push("(s.title LIKE ? OR s.description LIKE ?)");
      storylineParams.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (theme) {
      storylineConds.push(
        "(',' || COALESCE(s.tags, '') || ',') LIKE '%,' || ? || ',%'",
      );
      storylineParams.push(theme);
    }

    if (type === "all" || type === "storyline") {
      results.storylines = db
        .prepare(
          `
        SELECT s.id, s.title, s.description, s.cover_image, s.tags,
          (SELECT COUNT(*) FROM chapters c WHERE c.storyline_id = s.id AND c.status = 'published') as chapter_count
        FROM storylines s
        WHERE ${storylineConds.join(" AND ")}
        ORDER BY s.sort_order ASC
      `,
        )
        .all(...storylineParams);
    }

    if (type === "all" || type === "chapter") {
      const chapters = db
        .prepare(
          `
        SELECT c.id, c.title, c.date, c.content, c.tags, c.view_count,
          c.flower_count, c.comment_count, s.id as storyline_id, s.title as storyline_title
        FROM chapters c
        LEFT JOIN storylines s ON c.storyline_id = s.id
        WHERE ${chapterConds.join(" AND ")}
        ORDER BY c.date ASC
      `,
        )
        .all(...chapterParams);
      results.chapters = chapters.map((c) => ({
        ...c,
        content: c.content ? c.content.substring(0, 200) : "",
      }));
    }

    results.total = results.storylines.length + results.chapters.length;

    // 记录搜索日志（仅在有实际检索条件时）
    if (keyword || theme || startDate || endDate) {
      try {
        const visitorId = getVisitorIdFromRequest(req);
        db.prepare(
          `INSERT INTO search_logs (visitor_id, keyword, search_type, result_count, created_at)
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        ).run(visitorId, keyword || theme || "", type, results.total);
      } catch (e) {
        // 日志写入失败不影响检索结果
      }
    }

    jsonResponse(res, results);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// 热门主题标签
router.get("/search/themes", (req, res) => {
  try {
    const rows = db
      .prepare(
        `
      SELECT COALESCE(c.tags, '') as tags FROM chapters c WHERE c.status = 'published' AND c.tags IS NOT NULL AND c.tags != ''
      UNION ALL
      SELECT COALESCE(s.tags, '') as tags FROM storylines s WHERE s.status = 'published' AND s.tags IS NOT NULL AND s.tags != ''
    `,
      )
      .all();

    const counter = {};
    rows.forEach((r) => {
      r.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((tag) => {
          counter[tag] = (counter[tag] || 0) + 1;
        });
    });

    const list = Object.entries(counter)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 30);

    jsonResponse(res, list);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// ============ 收藏 ============

router.get("/favorites", (req, res) => {
  try {
    const visitorId = getVisitorIdFromRequest(req);
    const { targetType } = req.query;
    if (!visitorId) {
      return jsonResponse(res, { list: [], total: 0 });
    }

    let whereClause = "WHERE f.visitor_id = ?";
    const params = [visitorId];
    if (targetType) {
      whereClause += " AND f.target_type = ?";
      params.push(targetType);
    }

    const favorites = db
      .prepare(
        `
      SELECT f.id, f.visitor_id, f.target_type, f.target_id, f.created_at
      FROM favorites f
      ${whereClause}
      ORDER BY f.created_at DESC
    `,
      )
      .all(...params);

    // 关联具体内容信息
    const list = favorites.map((fav) => {
      if (fav.target_type === "chapter") {
        const chapter = db
          .prepare(
            `SELECT c.id, c.title, c.date, c.images, s.title as storyline_title
             FROM chapters c LEFT JOIN storylines s ON c.storyline_id = s.id
             WHERE c.id = ?`,
          )
          .get(fav.target_id);
        return { ...fav, target: chapter };
      } else if (fav.target_type === "figure") {
        const figure = db
          .prepare("SELECT id, name, portrait, role FROM figures WHERE id = ?")
          .get(fav.target_id);
        return { ...fav, target: figure };
      }
      return fav;
    });

    jsonResponse(res, { list, total: list.length });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/favorites", (req, res) => {
  try {
    const visitorId = req.body.visitorId || getVisitorIdFromRequest(req);
    const { targetType, targetId } = req.body;
    if (!visitorId || !targetType || !targetId) {
      return errorResponse(res, "访客ID、收藏类型与目标ID不能为空", 400);
    }
    if (!["chapter", "figure"].includes(targetType)) {
      return errorResponse(res, "收藏类型无效", 400);
    }

    const exists = db
      .prepare(
        "SELECT id FROM favorites WHERE visitor_id = ? AND target_type = ? AND target_id = ?",
      )
      .get(visitorId, targetType, targetId);
    if (exists) {
      return jsonResponse(res, { favorited: true, message: "已收藏" });
    }

    db.prepare(
      `INSERT INTO favorites (visitor_id, target_type, target_id, created_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
    ).run(visitorId, targetType, targetId);

    jsonResponse(res, { favorited: true, message: "收藏成功" }, 201);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.post("/favorites/remove", (req, res) => {
  try {
    const visitorId = req.body.visitorId || getVisitorIdFromRequest(req);
    const { targetType, targetId } = req.body;
    if (!visitorId || !targetType || !targetId) {
      return errorResponse(res, "访客ID、收藏类型与目标ID不能为空", 400);
    }

    db.prepare(
      "DELETE FROM favorites WHERE visitor_id = ? AND target_type = ? AND target_id = ?",
    ).run(visitorId, targetType, targetId);

    jsonResponse(res, { favorited: false, message: "已取消收藏" });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/favorites/check", (req, res) => {
  try {
    const visitorId = getVisitorIdFromRequest(req);
    const { targetType, targetId } = req.query;
    if (!visitorId || !targetType || !targetId) {
      return jsonResponse(res, { favorited: false });
    }

    const row = db
      .prepare(
        "SELECT id FROM favorites WHERE visitor_id = ? AND target_type = ? AND target_id = ?",
      )
      .get(visitorId, targetType, targetId);

    jsonResponse(res, { favorited: !!row });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// ============ 浏览足迹 ============

router.get("/footprints", (req, res) => {
  try {
    const visitorId = getVisitorIdFromRequest(req);
    if (!visitorId) {
      return jsonResponse(res, { list: [], total: 0 });
    }

    const rows = db
      .prepare(
        `
      SELECT fp.chapter_id, fp.viewed_at,
        c.title, c.date, c.images, c.view_count,
        s.id as storyline_id, s.title as storyline_title
      FROM footprints fp
      INNER JOIN chapters c ON fp.chapter_id = c.id
      LEFT JOIN storylines s ON c.storyline_id = s.id
      WHERE fp.visitor_id = ?
      ORDER BY fp.viewed_at DESC
    `,
      )
      .all(visitorId);

    jsonResponse(res, { list: rows, total: rows.length });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

router.get("/footprints/last", (req, res) => {
  try {
    const visitorId = getVisitorIdFromRequest(req);
    if (!visitorId) {
      return jsonResponse(res, null);
    }

    const row = db
      .prepare(
        `
      SELECT fp.chapter_id, fp.viewed_at,
        c.title, c.date, c.images,
        s.id as storyline_id, s.title as storyline_title
      FROM footprints fp
      INNER JOIN chapters c ON fp.chapter_id = c.id
      LEFT JOIN storylines s ON c.storyline_id = s.id
      WHERE fp.visitor_id = ?
      ORDER BY fp.viewed_at DESC
      LIMIT 1
    `,
      )
      .get(visitorId);

    jsonResponse(res, row);
  } catch (err) {
    errorResponse(res, err.message);
  }
});

// ============ 人物关系网 ============

router.get("/figures/:id/relations", (req, res) => {
  try {
    const { id } = req.params;

    const figure = db.prepare("SELECT id FROM figures WHERE id = ?").get(id);
    if (!figure) {
      return errorResponse(res, "人物不存在", 404);
    }

    const relations = db
      .prepare(
        `
      SELECT
        CASE WHEN fr.figure_id_a = ? THEN fr.figure_id_b ELSE fr.figure_id_a END as related_id,
        f.name, f.portrait, f.role, f.birth_date, f.death_date,
        fr.relation_type, fr.description
      FROM figure_relations fr
      INNER JOIN figures f
        ON f.id = CASE WHEN fr.figure_id_a = ? THEN fr.figure_id_b ELSE fr.figure_id_a END
      WHERE fr.figure_id_a = ? OR fr.figure_id_b = ?
      ORDER BY fr.relation_type ASC
    `,
      )
      .all(id, id, id, id);

    // 按关系类型分组
    const grouped = {};
    relations.forEach((r) => {
      if (!grouped[r.relation_type]) grouped[r.relation_type] = [];
      grouped[r.relation_type].push(r);
    });

    jsonResponse(res, {
      figureId: parseInt(id),
      total: relations.length,
      relations,
      grouped,
    });
  } catch (err) {
    errorResponse(res, err.message);
  }
});

export default router;
