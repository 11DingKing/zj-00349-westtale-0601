import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { getDb } from "./db/index.js";
import { runMigrationsV2 } from "./scripts/migrate-v2.js";
import { runScheduledTasks } from "./utils/helpers.js";

import publicRoutes from "./routes/public.js";
import contentRoutes from "./routes/content.js";
import interactionRoutes from "./routes/interaction.js";
import personalRoutes from "./routes/personal.js";
import adminRoutes from "./routes/admin.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

getDb();
runMigrationsV2();

const uploadsDir = path.join(__dirname, "../data/uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/api/uploads", express.static(uploadsDir));

app.use("/api", publicRoutes);
app.use("/api", contentRoutes);
app.use("/api", interactionRoutes);
app.use("/api", personalRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    code: 0,
    message: "ok",
    data: { timestamp: new Date().toISOString() },
  });
});

const clientDist = path.join(__dirname, "../../client/dist");
app.use(express.static(clientDist));

app.get("*", (req, res) => {
  const indexPath = path.join(clientDist, "index.html");
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).json({ code: 1, message: "Not Found" });
    }
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    code: 1,
    message: "服务器内部错误",
    data: null,
  });
});

runScheduledTasks();
const schedulerTimer = setInterval(() => {
  try {
    runScheduledTasks();
  } catch (e) {
    console.error("[定时任务] 执行失败:", e.message);
  }
}, 60 * 1000);

app.listen(PORT, () => {
  console.log(`\n🚀 西路军历史数字展陈后端服务已启动`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`📡 API 前缀: http://localhost:${PORT}/api`);
  console.log(`🔧 后台管理: http://localhost:${PORT}/admin\n`);
});

process.on("SIGINT", () => {
  clearInterval(schedulerTimer);
  process.exit(0);
});
process.on("SIGTERM", () => {
  clearInterval(schedulerTimer);
  process.exit(0);
});
