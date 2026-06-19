import { getDb, closeDb } from "../db/index.js";

const db = getDb();

function columnExists(table, column) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all();
  return rows.some((r) => r.name === column);
}

db.exec(`
  CREATE TABLE IF NOT EXISTS figure_relations (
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
  CREATE INDEX IF NOT EXISTS idx_figure_relations_a ON figure_relations(figure_id_a);
  CREATE INDEX IF NOT EXISTS idx_figure_relations_b ON figure_relations(figure_id_b);

  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(visitor_id, target_type, target_id)
  );
  CREATE INDEX IF NOT EXISTS idx_favorites_visitor ON favorites(visitor_id);
  CREATE INDEX IF NOT EXISTS idx_favorites_target ON favorites(target_type, target_id);

  CREATE TABLE IF NOT EXISTS search_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id TEXT,
    keyword TEXT NOT NULL,
    search_type TEXT DEFAULT 'all',
    result_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_search_logs_keyword ON search_logs(keyword);
  CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at);

  CREATE TABLE IF NOT EXISTS footprints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id TEXT NOT NULL,
    chapter_id INTEGER NOT NULL,
    viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(visitor_id, chapter_id),
    FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_footprints_visitor ON footprints(visitor_id);
  CREATE INDEX IF NOT EXISTS idx_footprints_chapter ON footprints(chapter_id);
`);
console.log("个性化浏览相关数据表已就绪");

if (!columnExists("chapters", "tags")) {
  db.exec("ALTER TABLE chapters ADD COLUMN tags TEXT");
  console.log("已为 chapters 增加 tags 字段");
} else {
  console.log("chapters.tags 字段已存在，跳过");
}

if (!columnExists("storylines", "tags")) {
  db.exec("ALTER TABLE storylines ADD COLUMN tags TEXT");
  console.log("已为 storylines 增加 tags 字段");
} else {
  console.log("storylines.tags 字段已存在，跳过");
}

const chapterTags = {
  "西渡黄河，踏上西征路": "西渡黄河,战役,开端",
  "一条山战斗，初战告捷": "一条山,战役,初战",
  "古浪血战，九军受挫": "古浪,血战,红九军",
  "永昌山丹，建立根据地": "根据地建设,永昌,山丹",
  "高台悲歌，五军殉难": "高台,血战,红五军,董振堂",
  "倪家营子苦战，绝境坚守": "倪家营子,坚守,突围",
  "石窝分兵，悲壮落幕": "石窝,分兵,祁连山",
  永恒的丰碑: "总结,精神,丰碑",
  "徐向前：西路军总指挥": "人物,总指挥,元帅",
  "陈昌浩：西路军政治委员": "人物,政委",
  "董振堂：红五军军长": "人物,军长,烈士,高台",
  "孙玉清：红九军军长": "人物,军长,烈士",
  "李先念：红三十军政治委员": "人物,政委,左支队",
  "杨克明：红五军政治部主任": "人物,主任,烈士,高台",
  "王树声：西路军副总指挥": "人物,副总指挥,大将",
  "西路军女战士：巾帼英雄": "人物,女战士,巾帼",
};

const updateChapterTags = db.prepare(
  "UPDATE chapters SET tags = ? WHERE title = ? AND (tags IS NULL OR tags = '')",
);
let tagUpdated = 0;
for (const [title, tags] of Object.entries(chapterTags)) {
  const result = updateChapterTags.run(tags, title);
  tagUpdated += result.changes;
}
console.log(`已为 ${tagUpdated} 个章节补充主题标签`);

const figureIdByName = (name) => {
  const row = db.prepare("SELECT id FROM figures WHERE name = ?").get(name);
  return row ? row.id : null;
};

const insertRelation = db.prepare(`
  INSERT OR IGNORE INTO figure_relations (figure_id_a, figure_id_b, relation_type, description)
  VALUES (?, ?, ?, ?)
`);

const relations = [
  ["徐向前", "陈昌浩", "上下级", "西路军总指挥与政治委员，共同指挥西路军作战"],
  ["徐向前", "王树声", "上下级", "西路军总指挥与副总指挥"],
  ["徐向前", "李特", "上下级", "西路军总指挥与参谋长"],
  ["徐向前", "李先念", "同部队", "同属红四方面军"],
  ["陈昌浩", "李先念", "战友", "红四方面军主要领导"],
  [
    "董振堂",
    "杨克明",
    "同部队",
    "同属红五军，军长与政治部主任，同在高台战斗中牺牲",
  ],
  ["董振堂", "黄超", "同部队", "同属红五军，军长与政治委员"],
  ["孙玉清", "陈海松", "同部队", "同属红九军，军长与政治委员"],
  ["孙玉清", "曾日三", "同部队", "同属红九军"],
  ["陈海松", "曾日三", "同部队", "同属红九军"],
  ["李先念", "程世才", "同部队", "同属红三十军，政治委员与军长"],
  ["李先念", "王树声", "战友", "西路军领导成员"],
  ["李先念", "黄超", "战友", "左支队共同到达新疆"],
  ["李先念", "李特", "战友", "左支队共同到达新疆"],
  ["黄超", "李特", "战友", "左支队成员，后同在新疆被错杀"],
];

let relationInserted = 0;
relations.forEach(([nameA, nameB, type, desc]) => {
  const idA = figureIdByName(nameA);
  const idB = figureIdByName(nameB);
  if (!idA || !idB) {
    console.warn(`跳过人物关系：${nameA} 或 ${nameB} 不存在`);
    return;
  }
  const [a, b] = idA <= idB ? [idA, idB] : [idB, idA];
  const result = insertRelation.run(a, b, type, desc);
  relationInserted += result.changes;
});
console.log(`已写入 ${relationInserted} 条人物关系（已存在的会被忽略）`);

closeDb();
console.log("\n数据库迁移完成！");
