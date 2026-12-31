import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("vidwharf.db");
db.execSync(`CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, name TEXT, uri TEXT, mime TEXT);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS later (id INTEGER PRIMARY KEY, link TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS status (id INTEGER PRIMARY KEY, name TEXT, uri TEXT, mime TEXT, created INTEGER)`);
// Adds the link column to older installs; fails harmlessly once it exists
try {
  db.execSync("ALTER TABLE history ADD COLUMN link TEXT");
} catch {}

export const addFile = (f, link) =>
  db.runSync(
    "INSERT INTO history (name, uri, mime, link) VALUES (?, ?, ?, ?)",
    f.name,
    f.uri,
    f.mime,
    link ?? null,
  );
export const getFiles = () =>
  db.getAllSync("SELECT * FROM history ORDER BY id DESC");
export const removeFile = (id) =>
  db.runSync("DELETE FROM history WHERE id = ?", id);
export const get = (key) =>
  db.getFirstSync("SELECT value FROM settings WHERE key = ?", key)?.value;
export const set = (key, value) =>
  db.runSync(
    "INSERT OR REPLACE INTO settings VALUES (?, ?)",
    key,
    String(value),
  );

export const saveLater = (link) =>
  db.runSync("INSERT OR IGNORE INTO later (link) VALUES (?)", link);
export const getLater = () =>
  db.getAllSync("SELECT * FROM later ORDER BY id DESC");
export const removeLater = (link) =>
  db.runSync("DELETE FROM later WHERE link = ?", link);

const SITES = [
  ["YouTube", /youtube\.com|youtu\.be/i],
  ["TikTok", /tiktok\.com/i],
  ["Instagram", /instagram\.com/i],
  ["X", /\/\/(www\.)?(twitter|x)\.com/i],
  ["Facebook", /facebook\.com|fb\.watch/i],
];
export const platform = (link) =>
  link ? (SITES.find(([, p]) => p.test(link))?.[0] ?? "Other") : null;

export const addStatus = (f) =>
  db.runSync(
    "INSERT INTO status (name, uri, mime, created) VALUES (?, ?, ?, ?)",
    f.name,
    f.uri,
    f.mime,
    Date.now(),
  );
export const getStatus = () =>
  db.getAllSync("SELECT * FROM status ORDER BY id DESC");
export const removeStatus = (id) =>
  db.runSync("DELETE FROM status WHERE id = ?", id);
