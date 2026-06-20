import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import Database from "better-sqlite3";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEST_PORT = 3099;
const BASE_URL = `http://localhost:${TEST_PORT}/api`;
const TEST_DB_PATH = path.join(__dirname, "../../data/westtale_test.db");

let testDb;
let server;
let serverProcess;

const assert = {
  equal(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(
        `${message || "断言失败"}: 期望 ${JSON.stringify(expected)}, 实际 ${JSON.stringify(actual)}`
      );
    }
  },
  notEqual(actual, expected, message) {
    if (actual === expected) {
      throw new Error(
        `${message || "断言失败"}: 期望不等于 ${JSON.stringify(expected)}, 实际等于`
      );
    }
  },
  ok(value, message) {
    if (!value) {
      throw new Error(`${message || "断言失败"}: 期望值为真，实际为 ${JSON.stringify(value)}`);
    }
  },
  deepEqual(actual, expected, message) {
    const actualStr = JSON.stringify(actual);
    const expectedStr = JSON.stringify(expected);
    if (actualStr !== expectedStr) {
      throw new Error(
        `${message || "断言失败"}: 期望 ${expectedStr}, 实际 ${actualStr}`
      );
    }
  },
  greaterThan(actual, expected, message) {
    if (!(actual > expected)) {
      throw new Error(
        `${message || "断言失败"}: 期望 ${actual} > ${expected}`
      );
    }
  },
  lessThan(actual, expected, message) {
    if (!(actual < expected)) {
      throw new Error(
        `${message || "断言失败"}: 期望 ${actual} < ${expected}`
      );
    }
  },
  includes(array, item, message) {
    if (!Array.isArray(array) || !array.includes(item)) {
      throw new Error(
        `${message || "断言失败"}: 数组 ${JSON.stringify(array)} 不包含 ${JSON.stringify(item)}`
      );
    }
  },
};

function request(apiPath, options = {}) {
  return new Promise((resolve, reject) => {
    const fullPath = BASE_URL + apiPath;
    const url = new URL(fullPath);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: options.method || "GET",
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            const data = body ? JSON.parse(body) : null;
            resolve({ status: res.statusCode, data, headers: res.headers });
          } catch (e) {
            resolve({ status: res.statusCode, data: body, headers: res.headers });
          }
        });
      }
    );
    req.on("error", reject);
    if (options.body) {
      req.write(JSON.stringify(options.body));
    }
    req.end();
  });
}

async function GET(path, headers) {
  return request(path, { method: "GET", headers });
}

async function POST(path, body, headers) {
  return request(path, { method: "POST", body, headers });
}

async function PATCH(path, body, headers) {
  return request(path, { method: "PATCH", body, headers });
}

function color(text, colorCode) {
  return `\x1b[${colorCode}m${text}\x1b[0m`;
}

const testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  failures: [],
};

async function runTest(name, fn) {
  testResults.total++;
  console.log(color(`\n  测试: ${name}`, "36"));
  try {
    await fn();
    testResults.passed++;
    console.log(color(`    ✓ 通过`, "32"));
  } catch (err) {
    testResults.failed++;
    testResults.failures.push({ name, error: err.message });
    console.log(color(`    ✗ 失败: ${err.message}`, "31"));
  }
}

function getTestDb() {
  if (!testDb) {
    testDb = new Database(TEST_DB_PATH);
    testDb.pragma("journal_mode = WAL");
    testDb.pragma("foreign_keys = ON");
  }
  return testDb;
}

function closeTestDb() {
  if (testDb) {
    testDb.close();
    testDb = null;
  }
}

function initTestDatabase() {
  const db = getTestDb();

  db.exec(`
    DROP TABLE IF EXISTS footprints;
    DROP TABLE IF EXISTS search_logs;
    DROP TABLE IF EXISTS favorites;
    DROP TABLE IF EXISTS figure_relations;
    DROP TABLE IF EXISTS visitor_progress;
    DROP TABLE IF EXISTS views;
    DROP TABLE IF EXISTS flowers;
    DROP TABLE IF EXISTS comments;
    DROP TABLE IF EXISTS chapter_figures;
    DROP TABLE IF EXISTS chapter_artifacts;
    DROP TABLE IF EXISTS chapter_versions;
    DROP TABLE IF EXISTS sensitive_words;
    DROP TABLE IF EXISTS figures;
    DROP TABLE IF EXISTS artifacts;
    DROP TABLE IF EXISTS chapters;
    DROP TABLE IF EXISTS storylines;

    CREATE TABLE storylines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      cover_image TEXT,
      tags TEXT,
      sort_order INTEGER DEFAULT 0,
      status TEXT DEFAULT 'published',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      storyline_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      date TEXT NOT NULL,
      content TEXT,
      images TEXT,
      video_url TEXT,
      tags TEXT,
      sort_order INTEGER DEFAULT 0,
      status TEXT DEFAULT 'published',
      view_count INTEGER DEFAULT 0,
      flower_count INTEGER DEFAULT 0,
      comment_count INTEGER DEFAULT 0,
      publish_at TEXT,
      unpublish_at TEXT,
      edit_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (storyline_id) REFERENCES storylines(id) ON DELETE CASCADE
    );

    CREATE TABLE artifacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      image TEXT,
      category TEXT,
      era TEXT,
      view_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE figures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      birth_date TEXT,
      death_date TEXT,
      description TEXT,
      portrait TEXT,
      role TEXT,
      view_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE chapter_artifacts (
      chapter_id INTEGER NOT NULL,
      artifact_id INTEGER NOT NULL,
      PRIMARY KEY (chapter_id, artifact_id),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
      FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
    );

    CREATE TABLE chapter_figures (
      chapter_id INTEGER NOT NULL,
      figure_id INTEGER NOT NULL,
      PRIMARY KEY (chapter_id, figure_id),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
      FOREIGN KEY (figure_id) REFERENCES figures(id) ON DELETE CASCADE
    );

    CREATE TABLE comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chapter_id INTEGER NOT NULL,
      visitor_name TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      like_count INTEGER DEFAULT 0,
      sensitive_hits TEXT,
      flagged INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE flowers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chapter_id INTEGER NOT NULL,
      visitor_name TEXT,
      message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      visitor_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE visitor_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT NOT NULL,
      chapter_id INTEGER NOT NULL,
      watched INTEGER DEFAULT 0,
      last_position INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(visitor_id, chapter_id),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE figure_relations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      figure_id_a INTEGER NOT NULL,
      figure_id_b INTEGER NOT NULL,
      relation_type TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(figure_id_a, figure_id_b),
      FOREIGN KEY (figure_id_a) REFERENCES figures(id) ON DELETE CASCADE,
      FOREIGN KEY (figure_id_b) REFERENCES figures(id) ON DELETE CASCADE
    );

    CREATE TABLE favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(visitor_id, target_type, target_id)
    );

    CREATE TABLE search_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT,
      keyword TEXT NOT NULL,
      search_type TEXT DEFAULT 'all',
      result_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE footprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT NOT NULL,
      chapter_id INTEGER NOT NULL,
      viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(visitor_id, chapter_id),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );

    CREATE TABLE chapter_versions (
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

    CREATE TABLE sensitive_words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT NOT NULL UNIQUE,
      category TEXT DEFAULT '通用',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX idx_chapters_storyline ON chapters(storyline_id);
    CREATE INDEX idx_chapters_status ON chapters(status);
    CREATE INDEX idx_comments_chapter ON comments(chapter_id);
    CREATE INDEX idx_comments_status ON comments(status);
    CREATE INDEX idx_flowers_chapter ON flowers(chapter_id);
    CREATE INDEX idx_views_target ON views(target_type, target_id);
    CREATE INDEX idx_figure_relations_a ON figure_relations(figure_id_a);
    CREATE INDEX idx_figure_relations_b ON figure_relations(figure_id_b);
    CREATE INDEX idx_favorites_visitor ON favorites(visitor_id);
    CREATE INDEX idx_favorites_target ON favorites(target_type, target_id);
    CREATE INDEX idx_search_logs_keyword ON search_logs(keyword);
    CREATE INDEX idx_search_logs_created ON search_logs(created_at);
    CREATE INDEX idx_footprints_visitor ON footprints(visitor_id);
    CREATE INDEX idx_footprints_chapter ON footprints(chapter_id);
    CREATE INDEX idx_chapter_versions_chapter ON chapter_versions(chapter_id);
    CREATE INDEX idx_sensitive_words_word ON sensitive_words(word);
  `);

  const insertStoryline = db.prepare(`
    INSERT INTO storylines (title, description, cover_image, sort_order, status)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertChapter = db.prepare(`
    INSERT INTO chapters (storyline_id, title, date, content, images, sort_order, status, view_count, flower_count, comment_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertArtifact = db.prepare(`
    INSERT INTO artifacts (name, description, image, category, era, view_count)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertFigure = db.prepare(`
    INSERT INTO figures (name, birth_date, death_date, description, portrait, role, view_count)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertChapterArtifact = db.prepare(`
    INSERT OR IGNORE INTO chapter_artifacts (chapter_id, artifact_id)
    VALUES (?, ?)
  `);

  const insertChapterFigure = db.prepare(`
    INSERT OR IGNORE INTO chapter_figures (chapter_id, figure_id)
    VALUES (?, ?)
  `);

  const insertSensitiveWord = db.prepare(`
    INSERT OR IGNORE INTO sensitive_words (word, category)
    VALUES (?, ?)
  `);

  const storylines = [
    {
      title: "测试故事线1：西征序曲",
      description: "这是一条测试故事线，用于集成测试",
      cover_image: "test://cover1.jpg",
      sort_order: 1,
      status: "published",
    },
    {
      title: "测试故事线2：英雄人物",
      description: "第二条测试故事线",
      cover_image: "test://cover2.jpg",
      sort_order: 2,
      status: "published",
    },
    {
      title: "测试故事线3：草稿状态",
      description: "草稿状态的故事线，不应该被访客看到",
      cover_image: "test://cover3.jpg",
      sort_order: 3,
      status: "draft",
    },
  ];

  const storylineIds = [];
  storylines.forEach((s) => {
    const result = insertStoryline.run(
      s.title,
      s.description,
      s.cover_image,
      s.sort_order,
      s.status
    );
    storylineIds.push(result.lastInsertRowid);
  });

  const chapters = [
    {
      storyline_idx: 0,
      title: "章节1：西渡黄河",
      date: "1936-10-24",
      content: "测试章节内容1",
      images: JSON.stringify(["test://img1.jpg", "test://img2.jpg"]),
      sort_order: 1,
      status: "published",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
    {
      storyline_idx: 0,
      title: "章节2：一条山战斗",
      date: "1936-10-27",
      content: "测试章节内容2",
      images: JSON.stringify(["test://img3.jpg"]),
      sort_order: 2,
      status: "published",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
    {
      storyline_idx: 0,
      title: "章节3：古浪血战",
      date: "1936-11-10",
      content: "测试章节内容3",
      images: JSON.stringify([]),
      sort_order: 3,
      status: "draft",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
    {
      storyline_idx: 0,
      title: "章节4：高台悲歌",
      date: "1937-01-20",
      content: "测试章节内容4",
      images: JSON.stringify(["test://img4.jpg"]),
      sort_order: 4,
      status: "published",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
    {
      storyline_idx: 1,
      title: "章节5：徐向前元帅",
      date: "1901-1990",
      content: "测试人物章节",
      images: JSON.stringify(["test://img5.jpg"]),
      sort_order: 1,
      status: "published",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
    {
      storyline_idx: 1,
      title: "章节6：董振堂军长",
      date: "1895-1937",
      content: "测试人物章节2",
      images: JSON.stringify(["test://img6.jpg"]),
      sort_order: 2,
      status: "published",
      view_count: 0,
      flower_count: 0,
      comment_count: 0,
    },
  ];

  const chapterIds = [];
  chapters.forEach((c) => {
    const result = insertChapter.run(
      storylineIds[c.storyline_idx],
      c.title,
      c.date,
      c.content,
      c.images,
      c.sort_order,
      c.status,
      c.view_count,
      c.flower_count,
      c.comment_count
    );
    chapterIds.push(result.lastInsertRowid);
  });

  const artifacts = [
    {
      name: "测试文物1：望远镜",
      description: "测试文物描述1",
      image: "test://art1.jpg",
      category: "武器装备",
      era: "1936",
      view_count: 0,
    },
    {
      name: "测试文物2：军帽",
      description: "测试文物描述2",
      image: "test://art2.jpg",
      category: "生活用品",
      era: "1936",
      view_count: 0,
    },
    {
      name: "测试文物3：干粮袋",
      description: "测试文物描述3",
      image: "test://art3.jpg",
      category: "生活用品",
      era: "1937",
      view_count: 0,
    },
  ];

  const artifactIds = [];
  artifacts.forEach((a) => {
    const result = insertArtifact.run(
      a.name,
      a.description,
      a.image,
      a.category,
      a.era,
      a.view_count
    );
    artifactIds.push(result.lastInsertRowid);
  });

  const figures = [
    {
      name: "测试人物1：徐向前",
      birth_date: "1901-11-08",
      death_date: "1990-09-21",
      description: "测试人物描述1",
      portrait: "test://fig1.jpg",
      role: "西路军总指挥",
      view_count: 0,
    },
    {
      name: "测试人物2：董振堂",
      birth_date: "1895-12-21",
      death_date: "1937-01-20",
      description: "测试人物描述2",
      portrait: "test://fig2.jpg",
      role: "红五军军长",
      view_count: 0,
    },
    {
      name: "测试人物3：李先念",
      birth_date: "1909-06-23",
      death_date: "1992-06-21",
      description: "测试人物描述3",
      portrait: "test://fig3.jpg",
      role: "红三十军政治委员",
      view_count: 0,
    },
    {
      name: "测试人物4：陈昌浩",
      birth_date: "1906-09-18",
      death_date: "1967-07-30",
      description: "测试人物描述4",
      portrait: "test://fig4.jpg",
      role: "西路军政治委员",
      view_count: 0,
    },
  ];

  const figureIds = [];
  figures.forEach((f) => {
    const result = insertFigure.run(
      f.name,
      f.birth_date,
      f.death_date,
      f.description,
      f.portrait,
      f.role,
      f.view_count
    );
    figureIds.push(result.lastInsertRowid);
  });

  const chapterArtifactRelations = [
    { chapter_idx: 0, artifacts: [0, 1] },
    { chapter_idx: 1, artifacts: [1, 2] },
    { chapter_idx: 3, artifacts: [0] },
  ];

  chapterArtifactRelations.forEach((rel) => {
    const chapterId = chapterIds[rel.chapter_idx];
    rel.artifacts.forEach((artIdx) => {
      insertChapterArtifact.run(chapterId, artifactIds[artIdx]);
    });
  });

  const chapterFigureRelations = [
    { chapter_idx: 0, figures: [0, 3] },
    { chapter_idx: 1, figures: [0] },
    { chapter_idx: 3, figures: [1] },
    { chapter_idx: 4, figures: [0] },
    { chapter_idx: 5, figures: [1] },
  ];

  chapterFigureRelations.forEach((rel) => {
    const chapterId = chapterIds[rel.chapter_idx];
    rel.figures.forEach((figIdx) => {
      insertChapterFigure.run(chapterId, figureIds[figIdx]);
    });
  });

  const sensitiveWords = [
    ["广告推广", "广告"],
    ["加微信", "广告"],
    ["色情", "违规"],
    ["赌博", "违规"],
    ["辱骂", "违规"],
  ];

  sensitiveWords.forEach(([word, category]) => {
    insertSensitiveWord.run(word, category);
  });

  console.log(color("测试数据库初始化完成", "32"));
  console.log(
    `  故事线: ${storylineIds.length} 条, 章节: ${chapterIds.length} 个, 文物: ${artifactIds.length} 件, 人物: ${figureIds.length} 位`
  );

  return {
    storylineIds,
    chapterIds,
    artifactIds,
    figureIds,
  };
}

function cleanupTestDatabase() {
  closeTestDb();
  const dbFiles = [
    TEST_DB_PATH,
    TEST_DB_PATH + "-shm",
    TEST_DB_PATH + "-wal",
  ];
  dbFiles.forEach((f) => {
    if (fs.existsSync(f)) {
      fs.unlinkSync(f);
    }
  });
  console.log(color("\n测试数据库已清理", "32"));
}

function startTestServer() {
  return new Promise((resolve, reject) => {
    const serverEnv = {
      ...process.env,
      PORT: TEST_PORT,
      WESTTALE_DB_PATH: TEST_DB_PATH,
    };

    serverProcess = spawn("node", ["src/server.js"], {
      cwd: path.join(__dirname, "../.."),
      env: serverEnv,
      stdio: ["pipe", "pipe", "pipe"],
    });

    let serverReady = false;
    serverProcess.stdout.on("data", (data) => {
      const output = data.toString();
      if (output.includes("西路军历史数字展陈后端服务已启动") && !serverReady) {
        serverReady = true;
        setTimeout(resolve, 500);
      }
    });

    serverProcess.stderr.on("data", (data) => {
      console.error("[服务器stderr]:", data.toString());
    });

    serverProcess.on("error", reject);

    setTimeout(() => {
      if (!serverReady) {
        reject(new Error("测试服务器启动超时"));
      }
    }, 10000);
  });
}

function stopTestServer() {
  return new Promise((resolve) => {
    if (serverProcess) {
      serverProcess.on("exit", () => {
        resolve();
      });
      serverProcess.kill("SIGTERM");
    } else {
      resolve();
    }
  });
}

let testData;

async function main() {
  console.log(color("=".repeat(60), "35"));
  console.log(color("  西路军数字展陈 - 集成测试套件", "35"));
  console.log(color("=".repeat(60), "35"));

  try {
    cleanupTestDatabase();
    testData = initTestDatabase();
    await startTestServer();

    await runTest("健康检查接口正常", async () => {
      const res = await GET("/health");
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      assert.ok(res.data.data.timestamp, "应返回时间戳");
    });

    await runTest("访客主线1：拉取故事线列表（仅published）", async () => {
      const res = await GET("/storylines");
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      const storylines = res.data.data;
      assert.equal(storylines.length, 2, "应只返回2条已发布的故事线");
      assert.equal(storylines[0].title, "测试故事线1：西征序曲", "第一条故事线标题正确");
      assert.equal(storylines[1].title, "测试故事线2：英雄人物", "第二条故事线标题正确");
      assert.equal(storylines[0].sort_order, 1, "按sort_order排序");
      assert.equal(storylines[1].sort_order, 2, "按sort_order排序");
      storylines.forEach((s) => {
        assert.equal(s.status, "published", "所有返回的故事线都应是published状态");
        assert.ok(s.chapter_count !== undefined, "应包含chapter_count");
        assert.ok(s.total_views !== undefined, "应包含total_views");
      });
    });

    await runTest("访客主线2：进入某条故事线按时间脉络看章节", async () => {
      const storylineId = testData.storylineIds[0];
      const res = await GET(`/storylines/${storylineId}/chapters`);
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      const chapters = res.data.data;
      assert.equal(chapters.length, 3, "应返回3条已发布章节（排除draft状态的第3章）");
      assert.equal(chapters[0].title, "章节1：西渡黄河", "第一章标题正确");
      assert.equal(chapters[0].date, "1936-10-24", "按日期升序");
      assert.equal(chapters[1].title, "章节2：一条山战斗", "第二章标题正确");
      assert.equal(chapters[1].date, "1936-10-27", "按日期升序");
      assert.equal(chapters[2].title, "章节4：高台悲歌", "第三章标题正确（跳过了草稿）");
      assert.equal(chapters[2].date, "1937-01-20", "按日期升序");
      chapters.forEach((c) => {
        assert.equal(c.status, "published", "所有返回的章节都应是published状态");
        assert.ok(Array.isArray(c.images), "images应为数组");
      });
    });

    await runTest("访客主线3：打开章节看图文和关联的文物人物", async () => {
      const chapterId = testData.chapterIds[0];
      const res = await GET(`/chapters/${chapterId}`);
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      const chapter = res.data.data;
      assert.equal(chapter.title, "章节1：西渡黄河", "章节标题正确");
      assert.equal(chapter.content, "测试章节内容1", "章节内容正确");
      assert.ok(Array.isArray(chapter.images), "images应为数组");
      assert.equal(chapter.images.length, 2, "应有2张图片");
      assert.ok(chapter.storyline_title, "应包含所属故事线标题");
      assert.ok(Array.isArray(chapter.artifacts), "artifacts应为数组");
      assert.equal(chapter.artifacts.length, 2, "应关联2件文物");
      assert.equal(chapter.artifacts[0].name, "测试文物1：望远镜", "关联文物正确");
      assert.ok(Array.isArray(chapter.figures), "figures应为数组");
      assert.equal(chapter.figures.length, 2, "应关联2位人物");
      assert.equal(chapter.figures[0].name, "测试人物1：徐向前", "关联人物正确");
      assert.equal(chapter.figures[1].name, "测试人物4：陈昌浩", "关联人物正确");
      assert.ok(chapter.nextChapter, "应有nextChapter");
      assert.equal(chapter.nextChapter.title, "章节2：一条山战斗", "下一章正确");
    });

    await runTest("访客主线4：浏览量自增验证", async () => {
      const chapterId = testData.chapterIds[1];
      const res1 = await GET(`/chapters/${chapterId}`);
      const viewCount1 = res1.data.data.view_count;

      await GET(`/chapters/${chapterId}`);
      await GET(`/chapters/${chapterId}`);

      const res4 = await GET(`/chapters/${chapterId}`);
      const viewCount2 = res4.data.data.view_count;

      assert.equal(viewCount2, viewCount1 + 3, "浏览量应自增3次");

      const db = getTestDb();
      const viewLogCount = db
        .prepare("SELECT COUNT(*) as cnt FROM views WHERE target_type = 'chapter' AND target_id = ?")
        .get(chapterId).cnt;
      assert.greaterThan(viewLogCount, 0, "views表中应有对应的浏览记录");
    });

    await runTest("访客主线5：给章节献花并计数准确", async () => {
      const chapterId = testData.chapterIds[0];

      const preChapter = await GET(`/chapters/${chapterId}`);
      const preFlowerCount = preChapter.data.data.flower_count;

      const res1 = await POST(`/chapters/${chapterId}/flowers`, {
        visitorName: "测试访客1",
        message: "缅怀先烈",
      });
      assert.equal(res1.status, 201, "献花状态码应为201");
      assert.equal(res1.data.code, 0, "响应code应为0");
      assert.equal(res1.data.data.flowerCount, preFlowerCount + 1, "献花后计数+1");

      const res2 = await POST(`/chapters/${chapterId}/flowers`, {
        visitorName: "测试访客2",
        message: "致敬英雄",
      });
      assert.equal(res2.data.data.flowerCount, preFlowerCount + 2, "第二次献花计数+2");

      const chapterAfter = await GET(`/chapters/${chapterId}`);
      assert.equal(chapterAfter.data.data.flower_count, preFlowerCount + 2, "章节详情中的flower_count也应更新");

      const flowersRes = await GET(`/chapters/${chapterId}/flowers`);
      assert.equal(flowersRes.data.data.total, 2, "flowers列表应返回2条记录");
      const flowerVisitors = flowersRes.data.data.list.map((f) => f.visitor_name);
      assert.includes(flowerVisitors, "测试访客1", "应包含访客1的献花记录");
      assert.includes(flowerVisitors, "测试访客2", "应包含访客2的献花记录");
    });

    await runTest("访客主线6：留言提交后处于待审核不直接展示", async () => {
      const chapterId = testData.chapterIds[1];

      const preComments = await GET(`/chapters/${chapterId}/comments`);
      const preTotal = preComments.data.data.total;

      const postRes = await POST(`/chapters/${chapterId}/comments`, {
        visitorName: "留言访客1",
        content: "这是一条测试留言，内容正常",
      });
      assert.equal(postRes.status, 201, "留言提交状态码应为201");
      assert.equal(postRes.data.code, 0, "响应code应为0");
      assert.equal(postRes.data.data.success, true, "留言应提交成功");
      assert.equal(postRes.data.data.flagged, false, "不应命中敏感词");

      const afterComments = await GET(`/chapters/${chapterId}/comments`);
      assert.equal(afterComments.data.data.total, preTotal, "审核通过前列表不应显示新留言");
      assert.equal(afterComments.data.data.list.length, preTotal, "审核通过前列表不应显示新留言");

      const db = getTestDb();
      const pendingComment = db
        .prepare("SELECT * FROM comments WHERE chapter_id = ? AND visitor_name = ?")
        .get(chapterId, "留言访客1");
      assert.ok(pendingComment, "数据库中应有这条留言");
      assert.equal(pendingComment.status, "pending", "留言状态应为pending");
      assert.equal(pendingComment.flagged, 0, "flagged应为0");

      const chapterAfter = await GET(`/chapters/${chapterId}`);
      const dbChapter = db.prepare("SELECT comment_count FROM chapters WHERE id = ?").get(chapterId);
      assert.equal(dbChapter.comment_count, 1, "chapters表的comment_count应已+1");
    });

    await runTest("访客主线7：敏感词留言应被标记flagged", async () => {
      const chapterId = testData.chapterIds[1];

      const postRes = await POST(`/chapters/${chapterId}/comments`, {
        visitorName: "留言访客2",
        content: "这是一条含敏感词的留言，加微信联系我",
      });
      assert.equal(postRes.status, 201, "状态码应为201");
      assert.equal(postRes.data.data.flagged, true, "应命中敏感词被标记");
      assert.ok(postRes.data.data.sensitiveHits.length > 0, "应返回命中的敏感词列表");
      assert.includes(postRes.data.data.sensitiveHits, "加微信", "应命中'加微信'");

      const db = getTestDb();
      const flaggedComment = db
        .prepare("SELECT * FROM comments WHERE chapter_id = ? AND visitor_name = ?")
        .get(chapterId, "留言访客2");
      assert.equal(flaggedComment.status, "pending", "状态仍为pending");
      assert.equal(flaggedComment.flagged, 1, "数据库中flagged应为1");
    });

    await runTest("访客主线8：标记章节看过", async () => {
      const chapterId = testData.chapterIds[0];
      const visitorId = "test_visitor_001";

      const res = await POST(`/chapters/${chapterId}/mark-watched`, {
        visitorId,
      });
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      assert.equal(res.data.data.watched, true, "watched应为true");
      assert.equal(res.data.data.visitorId, visitorId, "visitorId应正确返回");

      const db = getTestDb();
      const progress = db
        .prepare("SELECT * FROM visitor_progress WHERE visitor_id = ? AND chapter_id = ?")
        .get(visitorId, chapterId);
      assert.ok(progress, "visitor_progress表中应有记录");
      assert.equal(progress.watched, 1, "watched字段应为1");

      const progressRes = await GET(`/progress?visitorId=${visitorId}`);
      assert.equal(progressRes.data.code, 0, "响应code应为0");
      assert.ok(progressRes.data.data.length > 0, "进度列表应有数据");
      const chapterProgress = progressRes.data.data.find((p) => p.chapter_id === chapterId);
      assert.ok(chapterProgress, "应包含该章节的进度");
      assert.equal(chapterProgress.watched, 1, "watched应为1");
    });

    await runTest("访客主线9：顺着人物串联他相关的章节", async () => {
      const figureId = testData.figureIds[0];

      const res = await GET(`/figures/${figureId}/storyline`);
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      assert.equal(res.data.data.figureName, "测试人物1：徐向前", "人物名称正确");
      assert.ok(Array.isArray(res.data.data.timeline), "timeline应为数组");

      const timeline = res.data.data.timeline;
      assert.equal(timeline.length, 3, "徐向前应关联3个章节");

      const chapterTitles = timeline.map((t) => t.title);
      assert.includes(chapterTitles, "章节1：西渡黄河", "应包含西渡黄河");
      assert.includes(chapterTitles, "章节2：一条山战斗", "应包含一条山战斗");
      assert.includes(chapterTitles, "章节5：徐向前元帅", "应包含徐向前元帅");

      const dates = timeline.map((t) => t.date);
      const sortedDates = [...dates].sort();
      assert.deepEqual(dates, sortedDates, "应按日期升序排列");

      timeline.forEach((item) => {
        assert.ok(item.chapterId, "每个条目应有chapterId");
        assert.ok(item.storyline_title, "每个条目应有storyline_title");
      });
    });

    await runTest("边界测试1：按人物串联只返回该人物关联的章节", async () => {
      const figureId = testData.figureIds[1];

      const res = await GET(`/figures/${figureId}/storyline`);
      const timeline = res.data.data.timeline;

      assert.equal(timeline.length, 2, "董振堂应只关联2个章节");
      const chapterTitles = timeline.map((t) => t.title);
      assert.includes(chapterTitles, "章节4：高台悲歌", "应包含高台悲歌");
      assert.includes(chapterTitles, "章节6：董振堂军长", "应包含董振堂军长");

      const db = getTestDb();
      const allChapters = db.prepare("SELECT id, title FROM chapters WHERE status = 'published'").all();
      const unassociatedChapters = allChapters.filter(
        (c) => !chapterTitles.includes(c.title) && c.title !== "章节2：一条山战斗" && c.title !== "章节1：西渡黄河" && c.title !== "章节5：徐向前元帅"
      );
      unassociatedChapters.forEach((c) => {
        const notInTimeline = !timeline.some((t) => t.chapterId === c.id);
        assert.ok(notInTimeline, `未关联的章节${c.title}不应出现在timeline中`);
      });
    });

    await runTest("边界测试2：章节下架后访客端隐藏", async () => {
      const chapterId = testData.chapterIds[0];

      const beforeRes = await GET(`/storylines/${testData.storylineIds[0]}/chapters`);
      const beforeCount = beforeRes.data.data.length;
      const chapterExists = beforeRes.data.data.some((c) => c.id === chapterId);
      assert.ok(chapterExists, "下架前章节应在列表中");

      await PATCH(`/admin/chapters/${chapterId}/status`, { status: "draft" });

      const afterRes = await GET(`/storylines/${testData.storylineIds[0]}/chapters`);
      const afterCount = afterRes.data.data.length;
      const chapterGone = !afterRes.data.data.some((c) => c.id === chapterId);
      assert.equal(afterCount, beforeCount - 1, "列表数量应减1");
      assert.ok(chapterGone, "下架后章节应从访客列表中消失");

      const detailRes = await GET(`/chapters/${chapterId}`);
      assert.equal(detailRes.status, 403, "直接访问下架章节应返回403");
      assert.equal(detailRes.data.code, 1, "响应code应为1（错误）");
      assert.equal(detailRes.data.message, "章节未发布", "错误消息正确");
    });

    await runTest("边界测试3：章节重新上架后访客端可见", async () => {
      const chapterId = testData.chapterIds[0];

      await PATCH(`/admin/chapters/${chapterId}/status`, { status: "published" });

      const listRes = await GET(`/storylines/${testData.storylineIds[0]}/chapters`);
      const chapterBack = listRes.data.data.some((c) => c.id === chapterId);
      assert.ok(chapterBack, "重新上架后章节应重新出现在列表中");

      const detailRes = await GET(`/chapters/${chapterId}`);
      assert.equal(detailRes.status, 200, "重新上架后章节详情可访问");
    });

    await runTest("边界测试4：草稿状态的故事线不出现在访客列表", async () => {
      const allRes = await GET("/storylines?status=draft");
      const allStorylines = allRes.data.data;
      const hasDraft = allStorylines.some((s) => s.status === "draft");
      assert.ok(hasDraft, "数据库中存在draft状态的故事线");

      const publicRes = await GET("/storylines");
      const publicStorylines = publicRes.data.data;
      const noDraftInPublic = publicStorylines.every((s) => s.status !== "draft");
      assert.ok(noDraftInPublic, "访客接口不应返回draft状态的故事线");
    });

    await runTest("边界测试5：浏览量累计准确性验证", async () => {
      const chapterId = testData.chapterIds[3];

      const db = getTestDb();
      const dbViewsBefore = db.prepare("SELECT view_count FROM chapters WHERE id = ?").get(chapterId).view_count;

      const res1 = await GET(`/chapters/${chapterId}`);

      const requests = [];
      for (let i = 0; i < 5; i++) {
        requests.push(GET(`/chapters/${chapterId}`));
      }
      await Promise.all(requests);

      await GET(`/chapters/${chapterId}`);

      const dbViewsAfter = db.prepare("SELECT view_count FROM chapters WHERE id = ?").get(chapterId).view_count;

      assert.equal(dbViewsAfter, dbViewsBefore + 7, "数据库中浏览量应准确累计7次（初始1次+5次并发+1次查询）");

      const viewLogs = db
        .prepare("SELECT COUNT(*) as cnt FROM views WHERE target_type = 'chapter' AND target_id = ?")
        .get(chapterId).cnt;
      assert.equal(viewLogs, dbViewsAfter, "views表中的记录数应等于chapters表的view_count");
    });

    await runTest("边界测试6：献花数累计准确性验证", async () => {
      const chapterId = testData.chapterIds[3];

      const res1 = await GET(`/chapters/${chapterId}`);
      const initialFlowers = res1.data.data.flower_count;

      await POST(`/chapters/${chapterId}/flowers`, { visitorName: "A", message: "" });
      await POST(`/chapters/${chapterId}/flowers`, { visitorName: "B", message: "" });
      await POST(`/chapters/${chapterId}/flowers`, { visitorName: "C", message: "" });

      const res5 = await GET(`/chapters/${chapterId}`);
      const finalFlowers = res5.data.data.flower_count;
      assert.equal(finalFlowers, initialFlowers + 3, "献花数应准确累计3次");

      const db = getTestDb();
      const dbFlowers = db.prepare("SELECT flower_count FROM chapters WHERE id = ?").get(chapterId).flower_count;
      assert.equal(dbFlowers, finalFlowers, "数据库中的flower_count应与API返回一致");

      const flowerRecords = db
        .prepare("SELECT COUNT(*) as cnt FROM flowers WHERE chapter_id = ?")
        .get(chapterId).cnt;
      assert.equal(flowerRecords, finalFlowers, "flowers表中的记录数应等于flower_count");
    });

    await runTest("边界测试7：留言审核通过后才展示", async () => {
      const chapterId = testData.chapterIds[2];

      await PATCH(`/admin/chapters/${chapterId}/status`, { status: "published" });

      await POST(`/chapters/${chapterId}/comments`, {
        visitorName: "待审核用户",
        content: "这条留言需要审核通过才显示",
      });

      const beforeApprove = await GET(`/chapters/${chapterId}/comments`);
      const beforeCount = beforeApprove.data.data.total;
      assert.equal(beforeCount, 0, "审核通过前列表为空");

      const db = getTestDb();
      const pendingComment = db
        .prepare("SELECT id FROM comments WHERE chapter_id = ? AND visitor_name = ? AND status = 'pending'")
        .get(chapterId, "待审核用户");
      assert.ok(pendingComment, "存在待审核留言");

      await PATCH(`/admin/comments/${pendingComment.id}/approve`);

      const afterApprove = await GET(`/chapters/${chapterId}/comments`);
      const afterCount = afterApprove.data.data.total;
      assert.equal(afterCount, 1, "审核通过后列表应有1条");
      assert.equal(afterApprove.data.data.list[0].visitor_name, "待审核用户", "应显示已审核的留言");
      assert.equal(afterApprove.data.data.list[0].status, "approved", "状态为approved");
    });

    await runTest("边界测试8：未发布章节不能献花和留言", async () => {
      const chapterId = testData.chapterIds[2];

      await PATCH(`/admin/chapters/${chapterId}/status`, { status: "draft" });

      const flowerRes = await POST(`/chapters/${chapterId}/flowers`, {
        visitorName: "测试",
        message: "",
      });
      assert.equal(flowerRes.status, 404, "未发布章节不能献花，应返回404");
      assert.equal(flowerRes.data.code, 1, "响应code应为1");
      assert.equal(flowerRes.data.message, "章节不存在或未发布", "错误消息正确");

      const commentRes = await POST(`/chapters/${chapterId}/comments`, {
        visitorName: "测试",
        content: "测试留言",
      });
      assert.equal(commentRes.status, 404, "未发布章节不能留言，应返回404");
      assert.equal(commentRes.data.code, 1, "响应code应为1");
      assert.equal(commentRes.data.message, "章节不存在或未发布", "错误消息正确");

      await PATCH(`/admin/chapters/${chapterId}/status`, { status: "published" });
    });

    await runTest("边界测试9：人物详情页也应正确返回关联章节", async () => {
      const figureId = testData.figureIds[0];

      const res = await GET(`/figures/${figureId}`);
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      assert.equal(res.data.data.name, "测试人物1：徐向前", "人物名称正确");
      assert.ok(Array.isArray(res.data.data.relatedChapters), "relatedChapters应为数组");
      assert.equal(res.data.data.relatedChapters.length, 3, "应关联3个章节");

      const db = getTestDb();
      const figureViewsBefore = db.prepare("SELECT view_count FROM figures WHERE id = ?").get(figureId).view_count;

      await GET(`/figures/${figureId}`);
      await GET(`/figures/${figureId}`);

      const figureViewsAfter = db.prepare("SELECT view_count FROM figures WHERE id = ?").get(figureId).view_count;
      assert.equal(figureViewsAfter, figureViewsBefore + 2, "人物浏览量也应自增");
    });

    await runTest("边界测试10：文物详情页应正确返回关联章节", async () => {
      const artifactId = testData.artifactIds[0];

      const res = await GET(`/artifacts/${artifactId}`);
      assert.equal(res.status, 200, "状态码应为200");
      assert.equal(res.data.code, 0, "响应code应为0");
      assert.equal(res.data.data.name, "测试文物1：望远镜", "文物名称正确");
      assert.ok(Array.isArray(res.data.data.relatedChapters), "relatedChapters应为数组");
      assert.equal(res.data.data.relatedChapters.length, 2, "应关联2个章节");

      const chapterTitles = res.data.data.relatedChapters.map((c) => c.title);
      assert.includes(chapterTitles, "章节1：西渡黄河", "应包含西渡黄河");
      assert.includes(chapterTitles, "章节4：高台悲歌", "应包含高台悲歌");
    });

    console.log("\n" + color("=".repeat(60), "35"));
    console.log(color("  测试结果汇总", "35"));
    console.log(color("=".repeat(60), "35"));
    console.log(`  总测试数: ${testResults.total}`);
    console.log(color(`  ✓ 通过: ${testResults.passed}`, "32"));
    console.log(color(`  ✗ 失败: ${testResults.failed}`, "31"));

    if (testResults.failures.length > 0) {
      console.log("\n" + color("失败的测试:", "31"));
      testResults.failures.forEach((f, i) => {
        console.log(color(`  ${i + 1}. ${f.name}`, "31"));
        console.log(color(`     ${f.error}`, "31"));
      });
    }

    console.log("");
  } catch (err) {
    console.error(color("测试执行出错:", "31"), err);
  } finally {
    await stopTestServer();
    cleanupTestDatabase();
  }

  process.exit(testResults.failed > 0 ? 1 : 0);
}

main().catch(console.error);
