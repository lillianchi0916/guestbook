const express = require("express");
const Database = require("better-sqlite3");

const app = express();
// 雲端平台會自己指定連接埠,所以優先讀環境變數;在自己電腦上則用 3000
const PORT = process.env.PORT || 3000;
// 刪除留言需要的管理密碼;上線時會改用環境變數設定真正的密碼
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "test1234";

// 開啟(或自動建立)資料庫檔案
const db = new Database("guestbook.db");

// 建立「留言表」:每一列是一則留言,有編號、名字、內容、時間四個欄位
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    text TEXT NOT NULL,
    time TEXT NOT NULL
  )
`);

app.use(express.json());
app.use(express.static("public"));

// API 1:取得所有留言(新的排前面)
app.get("/api/messages", (req, res) => {
  const rows = db
    .prepare("SELECT id, name, text, time FROM messages ORDER BY id DESC")
    .all();
  res.json(rows);
});

// API 2:新增留言
app.post("/api/messages", (req, res) => {
  const name = String(req.body.name || "").trim();
  const text = String(req.body.text || "").trim();

  if (!name || !text) {
    return res.status(400).json({ error: "請填寫名字和留言" });
  }
  if (name.length > 20 || text.length > 200) {
    return res.status(400).json({ error: "字數太多了" });
  }

  // 用 ? 當佔位符,資料庫會把內容當成「純文字」,不會當成指令執行,可防止被惡意輸入攻擊
  db.prepare("INSERT INTO messages (name, text, time) VALUES (?, ?, ?)")
    .run(name, text, new Date().toISOString());

  res.status(201).json({ ok: true });
});

// API 3:刪除留言(需要管理密碼)
app.delete("/api/messages/:id", (req, res) => {
  if (req.get("x-admin-password") !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "密碼錯誤" });
  }

  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM messages WHERE id = ?").run(id);

  if (result.changes === 0) {
    return res.status(404).json({ error: "找不到這則留言" });
  }
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`伺服器啟動:http://localhost:${PORT}`);
});