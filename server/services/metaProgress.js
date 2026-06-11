/**
 * 梦之镜面 - Meta Progress 永久升级系统
 *
 * 玩家每次死亡重生后保留梦境记忆 (Dream Memories)
 * 可在镜面大厅 (Mirror Lobby) 中购买永久升级
 * 升级效果影响每一次新的旅程
 */

const database = require('./database')

// ============================
// 初始化 - 添加数据库列
// ============================

function initMetaColumns() {
  try {
    database.db.exec(`ALTER TABLE meta_progress ADD COLUMN dream_memories INTEGER NOT NULL DEFAULT 0`)
  } catch (e) {
    // 列已存在,忽略
  }
  try {
    database.db.exec(`ALTER TABLE meta_progress ADD COLUMN mirror_upgrades TEXT NOT NULL DEFAULT '{}'`)
  } catch (e) {
    // 列已存在,忽略
  }
}

initMetaColumns()

// ============================
// 镜面升级定义
// ============================

const MIRROR_UPGRADES = {
  MIRROR_HP: {
    id: 'MIRROR_HP',
    name: '生命之镜',
    icon: '❤️',
    desc: '增加最大清醒值 (Max Lucidity)',
    maxLevel: 5,
    costs: [10, 20, 35, 55, 80],
    levels: [
      { bonus: 'maxLucidity +20' },
      { bonus: 'maxLucidity +40' },
      { bonus: 'maxLucidity +60' },
      { bonus: 'maxLucidity +80' },
      { bonus: 'maxLucidity +100' },
    ],
    /** 应用到 run 对象 */
    apply(run, level) {
      run.maxLucidity += level * 20
      run.lucidity += level * 20
    },
  },
  MIRROR_MP: {
    id: 'MIRROR_MP',
    name: '想象之镜',
    icon: '💭',
    desc: '增加最大想象力 (Max Imagination)',
    maxLevel: 5,
    costs: [8, 16, 28, 45, 65],
    levels: [
      { bonus: 'maxImagination +10' },
      { bonus: 'maxImagination +20' },
      { bonus: 'maxImagination +30' },
      { bonus: 'maxImagination +40' },
      { bonus: 'maxImagination +50' },
    ],
    apply(run, level) {
      run.maxImagination += level * 10
      run.imagination += level * 10
    },
  },
  MIRROR_LUCK: {
    id: 'MIRROR_LUCK',
    name: '幸运之镜',
    icon: '🍀',
    desc: '增加物品掉落率 (Item Drop Rate)',
    maxLevel: 3,
    costs: [15, 30, 50],
    levels: [
      { bonus: 'itemDropRate +5%' },
      { bonus: 'itemDropRate +10%' },
      { bonus: 'itemDropRate +15%' },
    ],
    /** 没有直接的 run 属性,用额外的 modifier */
    apply(run, level) {
      run._mirrorLuckBonus = level * 0.05
    },
  },
  MIRROR_INSIGHT: {
    id: 'MIRROR_INSIGHT',
    name: '洞察之镜',
    icon: '🔮',
    desc: '增加认知碎片获得量 (Cognition Gain)',
    maxLevel: 3,
    costs: [12, 25, 42],
    levels: [
      { bonus: 'cognitionGain +10%' },
      { bonus: 'cognitionGain +20%' },
      { bonus: 'cognitionGain +30%' },
    ],
    apply(run, level) {
      run.cognitionMultiplier = (run.cognitionMultiplier || 1) + level * 0.1
    },
  },
  MIRROR_COURAGE: {
    id: 'MIRROR_COURAGE',
    name: '勇气之镜',
    icon: '⚔️',
    desc: '减少战斗伤害 (Combat Damage Taken)',
    maxLevel: 3,
    costs: [15, 30, 50],
    levels: [
      { bonus: 'damageTaken -5%' },
      { bonus: 'damageTaken -10%' },
      { bonus: 'damageTaken -15%' },
    ],
    apply(run, level) {
      run._mirrorDamageReduction = level * 0.05
    },
  },
  MIRROR_VISION: {
    id: 'MIRROR_VISION',
    name: '远见之镜',
    icon: '👁️',
    desc: '解锁深层梦境内容提示',
    maxLevel: 1,
    costs: [100],
    levels: [
      { bonus: '深层梦境内容提示解锁' },
    ],
    apply(run, level) {
      run._mirrorVision = true
    },
  },
}

// ============================
// 内部辅助函数
// ============================

/**
 * 获取当前 meta_progress 行
 * 返回行对象或 null
 */
function getMetaRow() {
  const row = database.db.prepare('SELECT * FROM meta_progress WHERE id = 1').get()
  if (!row) return null
  return row
}

/**
 * 将行对象解析为程序友好的 meta 对象
 */
function parseMeta(row) {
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
    dreamMemories: row.dream_memories || 0,
    mirrorUpgrades: JSON.parse(row.mirror_upgrades || '{}'),
  }
}

/**
 * 更新 meta_progress 表中的 dream_memories 和 mirror_upgrades
 */
function saveMetaFields(dreamMemories, mirrorUpgrades) {
  const stmt = database.db.prepare(`
    UPDATE meta_progress SET
      dream_memories = @dreamMemories,
      mirror_upgrades = @mirrorUpgrades,
      updated_at = datetime('now')
    WHERE id = 1
  `)
  stmt.run({
    dreamMemories,
    mirrorUpgrades: JSON.stringify(mirrorUpgrades),
  })
}

// ============================
// 导出的公共 API
// ============================

/**
 * 根据单局数据计算获得的 Dream Memories (梦境记忆)
 *
 * 公式: floor(totalCognition / 100) + floor(roomCount / 10) + (layer - 1) * 3 + (defeatedEnemies * 2)
 *
 * @param {Object} run - 跑完一次梦境的 run 对象
 * @returns {number} 获得的梦境记忆
 */
function calculateDreamMemories(run) {
  const cognitionPart = Math.floor((run.cognition || 0) / 100)
  const roomPart = Math.floor((run.roomCount || 0) / 10)
  const layerPart = Math.max(0, (run.layer || 1) - 1) * 3
  const enemyPart = (run._defeatedCount || 0) * 2

  const total = cognitionPart + roomPart + layerPart + enemyPart
  return Math.max(1, total) // 至少给 1 点,鼓励不断游玩
}

/**
 * 在通关/死亡时结算梦境记忆
 * 返回结算信息
 */
function settleDreamMemories(run) {
  const earned = calculateDreamMemories(run)
  const meta = parseMeta(getMetaRow())

  // 写入前确保从数据库读最新的镜像升级数据,防止丢失
  const currentRow = getMetaRow()
  const currentMirrorUpgrades = JSON.parse(currentRow.mirror_upgrades || '{}')
  const currentDreamMemories = (currentRow.dream_memories || 0) + earned

  saveMetaFields(currentDreamMemories, currentMirrorUpgrades)

  return {
    earned,
    total: currentDreamMemories,
  }
}

/**
 * 获取当前镜像升级的等级
 *
 * @returns {Object} { MIRROR_HP: 2, MIRROR_MP: 1, ... }
 */
function getMirrorUpgrades() {
  const meta = parseMeta(getMetaRow())
  return meta.mirrorUpgrades
}

/**
 * 获取指定升级的下一级费用
 *
 * @param {string} upgradeId - 升级 ID (如 'MIRROR_HP')
 * @returns {Object|null} { currentLevel, nextLevel, cost, maxed }
 */
function getMirrorUpgradeCost(upgradeId) {
  const def = MIRROR_UPGRADES[upgradeId]
  if (!def) return null

  const upgrades = getMirrorUpgrades()
  const currentLevel = upgrades[upgradeId] || 0

  if (currentLevel >= def.maxLevel) {
    return { currentLevel, nextLevel: null, cost: null, maxed: true }
  }

  return {
    currentLevel,
    nextLevel: currentLevel + 1,
    cost: def.costs[currentLevel],
    maxed: false,
  }
}

/**
 * 消费梦境记忆购买升级
 *
 * @param {string} upgradeId - 升级 ID
 * @returns {Object} { success, message, cost, newLevel }
 */
function purchaseMirrorUpgrade(upgradeId) {
  const def = MIRROR_UPGRADES[upgradeId]
  if (!def) {
    return { success: false, message: '未知的镜面升级' }
  }

  // 从数据库读取最新数据
  const row = getMetaRow()
  const meta = parseMeta(row)
  const upgrades = meta.mirrorUpgrades
  const currentLevel = upgrades[upgradeId] || 0

  if (currentLevel >= def.maxLevel) {
    return { success: false, message: `「${def.name}」已满级` }
  }

  const cost = def.costs[currentLevel]
  if (meta.dreamMemories < cost) {
    return {
      success: false,
      message: `梦境记忆不足!需要 ${cost} 点,当前只有 ${meta.dreamMemories} 点`,
      need: cost,
      have: meta.dreamMemories,
    }
  }

  // 扣费升级
  const newUpgrades = { ...upgrades, [upgradeId]: currentLevel + 1 }
  const newMemories = meta.dreamMemories - cost
  saveMetaFields(newMemories, newUpgrades)

  return {
    success: true,
    message: `「${def.name}」升级至 ${currentLevel + 1}/${def.maxLevel}!`,
    upgradeId,
    newLevel: currentLevel + 1,
    cost,
    remainingMemories: newMemories,
  }
}

/**
 * 将当前所有镜子升级效果应用到新一局 run 上
 * 在游戏开始 (ENTER_DREAM) 时调用
 *
 * @param {Object} run - 新建的 run 对象 (会就地修改)
 */
function applyMirrorUpgrades(run) {
  const upgrades = getMirrorUpgrades()
  const applied = []

  for (const [upgradeId, level] of Object.entries(upgrades)) {
    if (level <= 0) continue
    const def = MIRROR_UPGRADES[upgradeId]
    if (!def || typeof def.apply !== 'function') continue

    def.apply(run, level)
    applied.push({ id: upgradeId, name: def.name, level })
  }

  return applied
}

/**
 * 获取完整的 meta 进度摘要,用于镜面大厅显示
 *
 * @returns {Object}
 */
function getMetaSummary() {
  const row = getMetaRow()
  if (!row) return null

  const meta = parseMeta(row)
  const upgrades = {}

  for (const [id, def] of Object.entries(MIRROR_UPGRADES)) {
    const level = meta.mirrorUpgrades[id] || 0
    upgrades[id] = {
      id: def.id,
      name: def.name,
      icon: def.icon,
      desc: def.desc,
      currentLevel: level,
      maxLevel: def.maxLevel,
      nextCost: level >= def.maxLevel ? null : def.costs[level],
      maxed: level >= def.maxLevel,
    }
  }

  return {
    // 基础统计
    totalRuns: meta.totalRuns,
    totalRooms: meta.totalRooms,
    deepestLayer: meta.deepestLayer,
    maxCognition: meta.maxCognition,
    totalCognition: meta.totalCognition,
    bestPath: meta.bestPath,
    defeatedEnemies: meta.defeatedEnemies,
    npcsMet: meta.npcsMet,
    longestRun: meta.longestRun,

    // 梦境记忆
    dreamMemories: meta.dreamMemories,
    mirrorUpgrades: upgrades,

    // 已解锁内容
    unlockedTraits: meta.unlockedTraits,
    unlockedItems: meta.unlockedItems,
  }
}

/**
 * 获取可解锁内容和当前进度门槛
 *
 * @returns {Array} 每个可解锁项的当前状态
 */
function getUnlockableContent() {
  const meta = parseMeta(getMetaRow())

  const unlockables = [
    // 总游玩次数解锁
    {
      type: 'trait',
      id: 'MEMORY_WEAVER',
      name: '记忆编织者',
      icon: '🧶',
      desc: '房间叙事连贯性增强,梦境叙事更加丰满',
      condition: 'totalRuns >= 3',
      threshold: 3,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 3),
      unlocked: meta.totalRuns >= 3,
      isNew: false, // 通过此系统新解锁
    },
    {
      type: 'trait',
      id: 'CHILDHOOD_FEAR',
      name: '童年阴影',
      icon: '🧸',
      desc: '击败梦魇双倍奖励(已有-在 database.updateMeta 中已处理)',
      condition: 'totalRuns >= 5',
      threshold: 5,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 5),
      unlocked: meta.totalRuns >= 5,
      isNew: false,
    },
    {
      type: 'anchor',
      id: 'CHAOS',
      name: '混沌',
      icon: '🌀',
      desc: '每局随机附加一个 modifier,改变游戏体验',
      condition: 'totalRuns >= 7',
      threshold: 7,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 7),
      unlocked: meta.totalRuns >= 7,
      isNew: false,
    },
    {
      type: 'trait',
      id: 'LUCKY',
      name: '幸运儿',
      icon: '🍀',
      desc: '所有判定+2加值(已有-在 database.updateMeta 中已处理)',
      condition: 'totalRuns >= 10',
      threshold: 10,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 10),
      unlocked: meta.totalRuns >= 10,
      isNew: false,
    },
    {
      type: 'anchor',
      id: 'LUCID_DREAM',
      name: '清醒梦',
      icon: '🌙',
      desc: '开局 +15 想象力加成',
      condition: 'totalRuns >= 15',
      threshold: 15,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 15),
      unlocked: meta.totalRuns >= 15,
      isNew: false,
    },
    {
      type: 'trait',
      id: 'DREAMWALKER',
      name: '梦境行者',
      icon: '🚶',
      desc: '可以预看 1 个房间的信息',
      condition: 'totalRuns >= 20',
      threshold: 20,
      current: meta.totalRuns,
      progress: Math.min(1, meta.totalRuns / 20),
      unlocked: meta.totalRuns >= 20,
      isNew: false,
    },

    // 层数解锁道具
    {
      type: 'item',
      id: 'ABYSS_EYE',
      name: '深渊之眼',
      icon: '👁️‍🗨️',
      desc: '揭示敌人弱点,战斗更有利',
      condition: 'deepestLayer >= 3',
      threshold: 3,
      current: meta.deepestLayer,
      progress: Math.min(1, meta.deepestLayer / 3),
      unlocked: meta.deepestLayer >= 3,
      isNew: false,
    },
    // 房间总数解锁道具
    {
      type: 'item',
      id: 'TIME_HOURGLASS',
      name: '时间沙漏',
      icon: '⌛',
      desc: '回溯上一次动作,重新选择',
      condition: 'totalRooms >= 200',
      threshold: 200,
      current: meta.totalRooms,
      progress: Math.min(1, meta.totalRooms / 200),
      unlocked: meta.totalRooms >= 200,
      isNew: false,
    },
    // 击败敌人总数解锁道具
    {
      type: 'item',
      id: 'NIGHTMARE_BLADE',
      name: '梦魇之刃',
      icon: '🗡️',
      desc: '战斗伤害 +50%',
      condition: 'defeatedEnemies >= 30',
      threshold: 30,
      current: meta.defeatedEnemies,
      progress: Math.min(1, meta.defeatedEnemies / 30),
      unlocked: meta.defeatedEnemies >= 30,
      isNew: false,
    },
  ]

  return unlockables
}

/**
 * 检查并解锁新的可解锁内容
 * 在 updateMeta 后调用,将新内容写入 unlocked_traits / unlocked_items
 */
function checkAndUnlockContent() {
  const row = getMetaRow()
  if (!row) return { newTraits: [], newItems: [] }

  const meta = parseMeta(row)
  const newTraits = []
  const newItems = []

  // 检查所有 unlockable 条件
  if (meta.totalRuns >= 3 && !meta.unlockedTraits.includes('MEMORY_WEAVER')) {
    newTraits.push('MEMORY_WEAVER')
  }
  if (meta.deepestLayer >= 3 && !meta.unlockedItems.includes('ABYSS_EYE')) {
    newItems.push('ABYSS_EYE')
  }
  if (meta.totalRooms >= 200 && !meta.unlockedItems.includes('TIME_HOURGLASS')) {
    newItems.push('TIME_HOURGLASS')
  }
  if (meta.defeatedEnemies >= 30 && !meta.unlockedItems.includes('NIGHTMARE_BLADE')) {
    newItems.push('NIGHTMARE_BLADE')
  }

  // CHAOS anchor 和 DREAMWALKER trait 是新的解锁类型,写进 unlocked_traits
  if (meta.totalRuns >= 7 && !meta.unlockedTraits.includes('CHAOS')) {
    newTraits.push('CHAOS')
  }
  if (meta.totalRuns >= 15 && !meta.unlockedTraits.includes('LUCID_DREAM')) {
    newTraits.push('LUCID_DREAM')
  }
  if (meta.totalRuns >= 20 && !meta.unlockedTraits.includes('DREAMWALKER')) {
    newTraits.push('DREAMWALKER')
  }

  if (newTraits.length === 0 && newItems.length === 0) {
    return { newTraits, newItems }
  }

  // 写回数据库
  const updatedTraits = [...meta.unlockedTraits, ...newTraits]
  const updatedItems = [...meta.unlockedItems, ...newItems]

  const stmt = database.db.prepare(`
    UPDATE meta_progress SET
      unlocked_traits = @traits,
      unlocked_items = @items,
      updated_at = datetime('now')
    WHERE id = 1
  `)
  stmt.run({
    traits: JSON.stringify(updatedTraits),
    items: JSON.stringify(updatedItems),
  })

  return { newTraits, newItems }
}

/**
 * 完整的关卡结算流程:
 * 1. 结算梦境记忆
 * 2. 检查新解锁内容
 * 3. 返回完整结算结果
 */
function settleRun(run) {
  const memoryResult = settleDreamMemories(run)
  const unlockResult = checkAndUnlockContent()

  return {
    dreamMemories: memoryResult,
    newUnlocks: unlockResult,
  }
}

module.exports = {
  // 常量
  MIRROR_UPGRADES,

  // 计算
  calculateDreamMemories,

  // 结算
  settleDreamMemories,
  settleRun,

  // 镜像升级
  getMirrorUpgrades,
  getMirrorUpgradeCost,
  purchaseMirrorUpgrade,
  applyMirrorUpgrades,

  // 汇总展示
  getMetaSummary,

  // 解锁内容
  getUnlockableContent,
  checkAndUnlockContent,
}
