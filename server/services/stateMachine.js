/**
 * 深层梦呓 (Oneironaut) - 游戏状态机
 * 所有游戏逻辑走状态转移，AI 只负责描述
 */

const GAME_STATES = {
  LOBBY: 'LOBBY',           // 现实准备 - 局外养成
  ENTER_DREAM: 'ENTER_DREAM', // 入梦 - 选择锚点
  EXPLORING: 'EXPLORING',     // 探索 - 房间/场景
  ENCOUNTER: 'ENCOUNTER',     // 遭遇 - NPC/事件
  COMBAT: 'COMBAT',           // 战斗 - 梦魇判定
  CHOICE: 'CHOICE',           // 抉择 - 选项分支
  POKER: 'POKER',             // 赌坊 - 扑克比大小
  AWAKENING: 'AWAKENING',     // 惊醒 - 结算
}

// 合法状态转移规则
const TRANSITIONS = {
  [GAME_STATES.LOBBY]:        [GAME_STATES.ENTER_DREAM],
  [GAME_STATES.ENTER_DREAM]:  [GAME_STATES.EXPLORING],
  [GAME_STATES.EXPLORING]:    [GAME_STATES.ENCOUNTER, GAME_STATES.COMBAT, GAME_STATES.CHOICE, GAME_STATES.POKER],
  [GAME_STATES.ENCOUNTER]:    [GAME_STATES.EXPLORING, GAME_STATES.AWAKENING],
  [GAME_STATES.COMBAT]:       [GAME_STATES.EXPLORING, GAME_STATES.AWAKENING],
  [GAME_STATES.CHOICE]:       [GAME_STATES.EXPLORING, GAME_STATES.COMBAT, GAME_STATES.ENCOUNTER, GAME_STATES.AWAKENING],
  [GAME_STATES.POKER]:        [GAME_STATES.EXPLORING, GAME_STATES.AWAKENING],
}

function canTransition(from, to) {
  return TRANSITIONS[from]?.includes(to) ?? false
}

// 安全的状态转移函数
function safeTransition(run, newState) {
  if (!canTransition(run.state, newState)) {
    console.error(`非法状态转移: ${run.state} -> ${newState}`)
    throw new Error(`非法状态转移: ${run.state} -> ${newState}`)
  }
  run.state = newState
  return run
}

// 内容池（顶部引入，避免 inline require）
const contentPool = require('./contentPool')

// 新建一个玩家存档
function createNewRun(playerMeta) {
  
  // 随机分配天赋（如果未指定）
  let trait = null
  if (playerMeta?.traitId) {
    trait = Object.values(contentPool.TRAITS).find(t => t.id === playerMeta.traitId)
  }
  if (!trait) {
    trait = contentPool.getRandomTrait()
  }
  
  // 梦境锚点
  let anchor = null
  if (playerMeta?.anchorId) {
    anchor = contentPool.getAnchor(playerMeta.anchorId)
  }
  
  const run = {
    runId: `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    state: GAME_STATES.ENTER_DREAM,
    layer: 1,           // 当前梦境层级 1-3
    room: 0,            // 当前房间序号
    lucidity: 100,       // 清醒值 (HP)
    maxLucidity: 100,
    imagination: 20,     // 想象力 (MP)
    maxImagination: 20,
    cognition: 0,        // 认知碎片 (货币)
    items: [],           // 持有道具
    traits: playerMeta?.traits ?? [], // 天赋标签
    trait: trait,         // 天赋对象
    anchor: anchor,       // 梦境锚点
    history: [],         // 文字历史
    npcsEncountered: [], // 已遇NPC
    roomCount: 0,        // 本轮探索房间数
    currentEnemy: null,  // 当前战斗中的敌人
    _lastBurgerRoom: -999, // 汉堡冷却追踪
    _burgerCount: 0,     // 汉堡计数
  }
  
  // 应用天赋效果
  trait.apply(run)
  
  return run
}

// 消耗清醒值
function applyDamage(run, amount) {
  run.lucidity = Math.max(0, run.lucidity - amount)
  if (run.lucidity <= 0) {
    run.state = GAME_STATES.AWAKENING
  }
  return run
}

// 消耗想象力
function consumeImagination(run, amount) {
  if (run.imagination < amount) return false
  run.imagination -= amount
  return true
}

// 获得认知碎片 (应用倍率加成)
function gainCognition(run, amount) {
  let multiplier = run.cognitionMultiplier || 1
  // 认知磁铁：+15%
  if (run.items && run.items.includes('COGNITION_MAGNET')) multiplier += 0.15
  // 流血的时钟：+50%
  if (run.items && run.items.includes('BLEEDING_CLOCK')) multiplier += 0.5
  run.cognition += Math.floor(amount * multiplier)
  return run
}

// 获得道具
function addItem(run, item) {
  run.items.push(item)
  return run
}

// 添加历史记录
function addHistory(run, entry) {
  run.history.push({
    text: entry,
    timestamp: Date.now(),
  })
  // 只保留最近 20 条上下文给 AI
  if (run.history.length > 20) {
    run.history = run.history.slice(-20)
  }
  return run
}

module.exports = {
  GAME_STATES,
  canTransition,
  safeTransition,
  createNewRun,
  applyDamage,
  consumeImagination,
  gainCognition,
  addItem,
  addHistory,
}
