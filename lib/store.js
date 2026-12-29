import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('vidwharf.db');
db.execSync(`CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, name TEXT, uri TEXT, mime TEXT);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`);

export const addFile = (f) => db.runSync('INSERT INTO history (name, uri, mime) VALUES (?, ?, ?)', f.name, f.uri, f.mime);
export const getFiles = () => db.getAllSync('SELECT * FROM history ORDER BY id DESC');
export const removeFile = (id) => db.runSync('DELETE FROM history WHERE id = ?', id);
export const get = (key) => db.getFirstSync('SELECT value FROM settings WHERE key = ?', key)?.value;
export const set = (key, value) => db.runSync('INSERT OR REPLACE INTO settings VALUES (?, ?)', key, String(value));
