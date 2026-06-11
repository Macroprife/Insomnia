/**
 * SQLite 持久化层 (使用 Node.js 内置 node:sqlite)
 */

const { DatabaseSync } = require('node:sqlite')
const path = require('path')
const fs = require('fs')

const DB_PATH = path.join(__dirname, '../data/game.db')

// 确保 data 目录存在
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

const db = new DatabaseSync(DB_PATH)

// 启用 WAL 模式
db.exec('PRAGMA journal_mode = WAL')

// 创建表
db.exec(`
  CREATE TABLE IF NOT EXISTS games (
    run_id TEXT PRIMARY KEY,
    state TEXT NOT NULL DEFAULT 'ENTER_DREAM',
    layer INTEGER NOT NULL DEFAULT 1,
    room INTEGER NOT NULL DEFAULT 0,
    room_count INTEGER NOT NULL DEFAULT 0,
    lucidity INTEGER NOT NULL DEFAULT 100,
    max_lucidity INTEGER NOT NULL DEFAULT 100,
    imagination INTEGER NOT NULL DEFAULT 20,
    max_imagination INTEGER NOT NULL DEFAULT 20,
    cognition INTEGER NOT NULL DEFAULT 0,
    cognition_multiplier REAL NOT NULL DEFAULT 1.0,
    items TEXT NOT NULL DEFAULT '[]',
    traits TEXT NOT NULL DEFAULT '[]',
    paths TEXT NOT NULL DEFAULT '[]',
    primary_path TEXT,
    last_destiny_room INTEGER NOT NULL DEFAULT 0,
    reveal_weakness INTEGER NOT NULL DEFAULT 0,
    memory_sight INTEGER NOT NULL DEFAULT 0,
    can_intimidate INTEGER NOT NULL DEFAULT 0,
    free_ability_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS game_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id TEXT NOT NULL,
    text TEXT NOT NULL,
    timestamp INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS meta_progress (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    total_runs INTEGER NOT NULL DEFAULT 0,
    total_rooms INTEGER NOT NULL DEFAULT 0,
    deepest_layer INTEGER NOT NULL DEFAULT 1,
    max_cognition INTEGER NOT NULL DEFAULT 0,
    total_cognition INTEGER NOT NULL DEFAULT 0,
    best_path TEXT,
    unlocked_traits TEXT NOT NULL DEFAULT '[]',
    unlocked_items TEXT NOT NULL DEFAULT '[]',
    defeated_enemies INTEGER NOT NULL DEFAULT 0,
    npcs_met INTEGER NOT NULL DEFAULT 0,
    longest_run INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_history_run_id ON game_history(run_id);
`);

// 初始化 meta_progress 行
db.exec(`INSERT OR IGNORE INTO meta_progress (id) VALUES (1)`)

// 预编译语句
const stmts = {
  insertGame: db.prepare(`
    INSERT INTO games (run_id, state, layer, room, room_count, lucidity, max_lucidity,
      imagination, max_imagination, cognition, cognition_multiplier, items, traits, paths,
      primary_path, last_destiny_room, reveal_weakness, memory_sight, can_intimidate, free_ability_count)
    VALUES (@runId, @state, @layer, @room, @roomCount, @lucidity, @maxLucidity,
      @imagination, @maxImagination, @cognition, @cognitionMultiplier, @items, @traits, @paths,
      @primaryPath, @lastDestinyRoom, @revealWeakness, @memorySight, @canIntimidate, @freeAbilityCount)
  `),

  updateGame: db.prepare(`
    UPDATE games SET
      state = @state, layer = @layer, room = @room, room_count = @roomCount,
      lucidity = @lucidity, max_lucidity = @maxLucidity,
      imagination = @imagination, max_imagination = @maxImagination,
      cognition = @cognition, cognition_multiplier = @cognitionMultiplier,
      items = @items, traits = @traits, paths = @paths,
      primary_path = @primaryPath, last_destiny_room = @lastDestinyRoom,
      reveal_weakness = @revealWeakness, memory_sight = @memorySight,
      can_intimidate = @canIntimidate, free_ability_count = @freeAbilityCount,
      updated_at = datetime('now')
    WHERE run_id = @runId
  `),

  getGame: db.prepare('SELECT * FROM games WHERE run_id = ?'),

  deleteGame: db.prepare('DELETE FROM games WHERE run_id = ?'),

  insertHistory: db.prepare(`
    INSERT INTO game_history (run_id, text, timestamp)
    VALUES (@runId, @text, @timestamp)
  `),

  getHistory: db.prepare(`
    SELECT text, timestamp FROM game_history
    WHERE run_id = ?
    ORDER BY timestamp DESC
    LIMIT ?
  `),

  deleteHistory: db.prepare('DELETE FROM game_history WHERE run_id = ?'),

  listGames: db.prepare(`
    SELECT run_id, state, layer, room_count, cognition, primary_path, updated_at
    FROM games
    ORDER BY updated_at DESC
    LIMIT ?
  `),

  // Meta 进度
  getMeta: db.prepare('SELECT * FROM meta_progress WHERE id = 1'),

  updateMeta: db.prepare(`
    UPDATE meta_progress SET
      total_runs = @totalRuns,
      total_rooms = @totalRooms,
      deepest_layer = @deepestLayer,
      max_cognition = @maxCognition,
      total_cognition = @totalCognition,
      best_path = @bestPath,
      unlocked_traits = @unlockedTraits,
      unlocked_items = @unlockedItems,
      defeated_enemies = @defeatedEnemies,
      npcs_met = @npcsMet,
      longest_run = @longestRun,
      updated_at = datetime('now')
    WHERE id = 1
  `),
}

// 保存游戏
function saveGame(run) {
  const data = serializeRun(run)
  const existing = stmts.getGame.get(run.runId)
  if (existing) {
    stmts.updateGame.run(data)
  } else {
    stmts.insertGame.run(data)
  }
}

// 加载游戏
function loadGame(runId) {
  const row = stmts.getGame.get(runId)
  if (!row) return null
  return deserializeRun(row)
}

// 删除游戏
function deleteGame(runId) {
  stmts.deleteHistory.run(runId)
  stmts.deleteGame.run(runId)
}

// 保存历史条目
function saveHistory(runId, text) {
  stmts.insertHistory.run({
    runId,
    text,
    timestamp: Date.now(),
  })
}

// 获取历史
function getHistory(runId, limit = 20) {
  return stmts.getHistory.all(runId, limit)
}

// 列出存档
function listGames(limit = 10) {
  return stmts.listGames.all(limit)
}

// 序列化
function serializeRun(run) {
  return {
    runId: run.runId,
    state: run.state,
    layer: run.layer,
    room: run.room,
    roomCount: run.roomCount,
    lucidity: run.lucidity,
    maxLucidity: run.maxLucidity,
    imagination: run.imagination,
    maxImagination: run.maxImagination,
    cognition: run.cognition,
    cognitionMultiplier: run.cognitionMultiplier || 1,
    items: JSON.stringify(run.items || []),
    traits: JSON.stringify(run.traits || []),
    paths: JSON.stringify(run.paths || []),
    primaryPath: run.primaryPath || null,
    lastDestinyRoom: run.lastDestinyRoom || 0,
    revealWeakness: run.revealWeakness ? 1 : 0,
    memorySight: run.memorySight ? 1 : 0,
    canIntimidate: run.canIntimidate ? 1 : 0,
    freeAbilityCount: run.freeAbilityCount || 0,
  }
}

// 反序列化
function deserializeRun(row) {
  return {
    runId: row.run_id,
    state: row.state,
    layer: row.layer,
    room: row.room,
    roomCount: row.room_count,
    lucidity: row.lucidity,
    maxLucidity: row.max_lucidity,
    imagination: row.imagination,
    maxImagination: row.max_imagination,
    cognition: row.cognition,
    cognitionMultiplier: row.cognition_multiplier,
    items: JSON.parse(row.items),
    traits: JSON.parse(row.traits),
    paths: JSON.parse(row.paths),
    primaryPath: row.primary_path,
    lastDestinyRoom: row.last_destiny_room,
    revealWeakness: !!row.reveal_weakness,
    memorySight: !!row.memory_sight,
    canIntimidate: !!row.can_intimidate,
    freeAbilityCount: row.free_ability_count,
    history: [],
  }
}

// 加载游戏并附带历史
function loadGameWithHistory(runId) {
  const run = loadGame(runId)
  if (!run) return null
  const historyRows = getHistory(runId, 20)
  run.history = historyRows.reverse().map(r => ({
    text: r.text,
    timestamp: r.timestamp,
  }))
  return run
}

// Meta 进度
function getMeta() {
  const row = stmts.getMeta.get()
  if (!row) return null
  return {
    totalRuns: row.total_runs,
    totalRooms: row.total_rooms,
    deepestLayer: row.deepest_layer,
    maxCognition: row.max_cognition,
    totalCognition: row.total_cognition,
    bestPath: row.best_path,
    unlockedTraits: JSON.parse(row.unlocked_traits || '[]'),
    unlockedItems: JSON.parse(row.unlocked_items || '[]'),
    defeatedEnemies: row.defeated_enemies,
    npcsMet: row.npcs_met,
    longestRun: row.longest_run,
  }
}

function updateMeta(run) {
  const meta = getMeta()
  if (!meta) return

  const updates = {
    totalRuns: meta.totalRuns + 1,
    totalRooms: meta.totalRooms + run.roomCount,
    deepestLayer: Math.max(meta.deepestLayer, run.layer),
    maxCognition: Math.max(meta.maxCognition, run.cognition),
    totalCognition: meta.totalCognition + run.cognition,
    bestPath: run.primaryPath || meta.bestPath,
    unlockedTraits: meta.unlockedTraits,
    unlockedItems: meta.unlockedItems,
    defeatedEnemies: meta.defeatedEnemies + (run._defeatedCount || 0),
    npcsMet: meta.npcsMet + (run.npcsEncountered?.length || 0),
    longestRun: Math.max(meta.longestRun, run.roomCount),
  }

  // 解锁天赋：完成5局解锁"童年阴影"，完成10局解锁"幸运儿"
  if (updates.totalRuns >= 5 && !updates.unlockedTraits.includes('CHILDHOOD_FEAR')) {
    updates.unlockedTraits.push('CHILDHOOD_FEAR')
  }
  if (updates.totalRuns >= 10 && !updates.unlockedTraits.includes('LUCKY')) {
    updates.unlockedTraits.push('LUCKY')
  }
  // 解锁道具：探索50个房间解锁"捕梦网"，100个房间解锁"清醒药剂"
  if (updates.totalRooms >= 50 && !updates.unlockedItems.includes('DREAM_CATCHER')) {
    updates.unlockedItems.push('DREAM_CATCHER')
  }
  if (updates.totalRooms >= 100 && !updates.unlockedItems.includes('LUCID_POTION')) {
    updates.unlockedItems.push('LUCID_POTION')
  }

  stmts.updateMeta.run({
    ...updates,
    unlockedTraits: JSON.stringify(updates.unlockedTraits),
    unlockedItems: JSON.stringify(updates.unlockedItems),
  })
}

module.exports = {
  db,
  saveGame,
  loadGame,
  loadGameWithHistory,
  deleteGame,
  saveHistory,
  getHistory,
  listGames,
  getMeta,
  updateMeta,
}
