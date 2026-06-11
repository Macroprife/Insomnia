/**
 * 暗骰判定引擎
 * 所有数值判定在此完成，AI 只负责描述
 */

// d20 骰子
function rollD20() {
  return Math.floor(Math.random() * 20) + 1
}

// 技能检定
function skillCheck(skillValue, difficulty, modifiers = 0, player = null) {
  const roll = rollD20()
  // 幸运儿天赋骰子加值
  const traitBonus = player?.trait?.diceBonus || 0
  const total = roll + skillValue + modifiers + traitBonus
  const success = total >= difficulty
  const margin = total - difficulty

  return {
    success,
    margin,           // 差值：正数=越容易，负数=越困难
    critical: roll === 20,   // 大成功
    fumble: roll === 1,      // 大失败
    roll,              // 原始骰值（调试用，不暴露给玩家）
  }
}

// 战斗判定
function combatCheck(player, action, enemy) {
  // 梦魇强度 → 难度
  const baseDifficulty = (enemy?.tier || 1) * 10

  // 根据动作类型选择技能
  const skillMap = {
    attack: player.lucidity * 0.3 + player.imagination * 0.2,
    defend: player.lucidity * 0.5,
    imagine: player.imagination * 0.6 + player.lucidity * 0.1,
    flee: 10, // 逃跑固定值，靠骰子
  }

  const skillValue = skillMap[action] || skillMap.attack
  const result = skillCheck(skillValue, baseDifficulty, 0, player)

  // 战斗结果映射
  let damageToPlayer = 0
  let damageToEnemy = 0
  let effect = ''
  // 童年阴影天赋：敌人更强但奖励翻倍
  const combatMult = player?.trait?.combatMultiplier || 1.0

  if (result.critical) {
    damageToEnemy = Math.floor((30 + Math.floor(Math.random() * 20)) * combatMult)
    effect = 'CRITICAL_HIT'
  } else if (result.fumble) {
    damageToPlayer = Math.floor((20 + Math.floor(Math.random() * 15)) * combatMult)
    effect = 'CRITICAL_FAIL'
  } else if (result.success) {
    if (action === 'flee') {
      // 逃跑成功：不造成伤害，只标记逃跑
      effect = 'FLEE'
    } else {
      damageToEnemy = Math.floor((15 + Math.floor(Math.random() * 15) + Math.floor(result.margin * 2)) * combatMult)
      effect = 'SUCCESS'
    }
  } else {
    damageToPlayer = Math.floor((10 + Math.floor(Math.random() * 10) + Math.floor(Math.abs(result.margin) * 1.5)) * combatMult)
    effect = action === 'flee' ? 'FLEE_FAIL' : 'FAIL'
  }

  return {
    ...result,
    effect,
    damageToPlayer,
    damageToEnemy,
    enemyDefeated: (enemy?.hp || 0) - damageToEnemy <= 0,
  }
}

// 道具使用判定
function itemCheck(player, item, target) {
  // 道具一般更容易成功
  const difficulty = 8
  const skillValue = player.imagination * 0.4
  return skillCheck(skillValue, difficulty)
}

// 自由输入解析 - 判断玩家想做什么
function parsePlayerAction(input) {
  const lower = input.toLowerCase().trim()

  // 破坏逻辑检测 - 使用完整短语匹配，避免误判
  const breakingPhrases = ['我是神', '消灭一切', '毁灭世界', '无敌', '开挂', '作弊']
  if (breakingPhrases.some(p => lower.includes(p))) {
    return { type: 'SANITY_BREAK', input }
  }

  // 战斗动作检测 - 使用动词开头或空格分隔的独立词
  const attackWords = ['攻击', '打他', '砍他', '击打', '出手', '出拳', '挥拳']
  const defendWords = ['防御', '抵挡', '躲避', '格挡', '闪避', '蹲下']
  const imagineWords = ['想象', '创造', '变出', '幻想', '凭空造']
  const fleeWords = ['逃跑', '撤退', '逃离', '转身跑', '溜了']

  if (attackWords.some(w => lower.includes(w))) {
    return { type: 'COMBAT', action: 'attack', input }
  }
  if (defendWords.some(w => lower.includes(w))) {
    return { type: 'COMBAT', action: 'defend', input }
  }
  if (imagineWords.some(w => lower.includes(w))) {
    return { type: 'COMBAT', action: 'imagine', input }
  }
  if (fleeWords.some(w => lower.includes(w))) {
    return { type: 'COMBAT', action: 'flee', input }
  }

  // 交互动作
  const interactWords = ['对话', '交谈', '询问', '问他', '跟他说', '和他说话', '聊天', '聊聊']
  if (interactWords.some(w => lower.includes(w))) {
    return { type: 'INTERACT', input }
  }

  // 探索动作
  const exploreWords = ['探索', '查看', '观察', '四处看看', '环顾', '搜查', '看看', '走走', '前进']
  if (exploreWords.some(w => lower.includes(w))) {
    return { type: 'EXPLORE', input }
  }

  // 使用道具
  const useItemWords = ['使用道具', '使用物品', '用道具', '用物品', '吃汉堡', '使用捕梦网', '使用月光石', '使用记忆碎片', '使用烟雾弹', '使用真相碎片', '使用清醒药剂']
  if (useItemWords.some(w => lower.includes(w))) {
    return { type: 'USE_ITEM', input }
  }

  // 默认当探索处理
  return { type: 'EXPLORE', input }
}

module.exports = {
  rollD20,
  skillCheck,
  combatCheck,
  itemCheck,
  parsePlayerAction,
}
