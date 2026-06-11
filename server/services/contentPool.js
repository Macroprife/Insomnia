/**
 * 内容池 - 房间细节注入 + NPC性格系统 + 天赋系统 + 道具系统
 * 让每次探索都有新鲜感
 *
 * Data loaded from JSON files in server/data/
 */

// Load data from JSON files
const DREAM_ANCHORS = require('../data/anchors.json')
const ITEMS_ARRAY = require('../data/items.json')
const TRAITS_ARRAY = require('../data/traits.json')
const DETAILS = require('../data/details.json')
const NPC_DATA = require('../data/npcs.json')
const NPC_PERSONALITIES = NPC_DATA.personalities
const NPC_MEMORIES = NPC_DATA.memories
const INTERACTION_EVENTS = require('../data/interactions.json')

// Build indexed maps from arrays
const ITEMS = {}
for (const item of ITEMS_ARRAY) {
  ITEMS[item.id] = item
}

// Trait effects that can't live in JSON (functions)
const TRAIT_EFFECTS = {
  INSOMNIAC: {
    apply: (run) => { run.maxLucidity += 30; run.lucidity += 30 },
  },
  DAYDREAMER: {
    apply: (run) => { run.maxImagination += 15; run.imagination += 15 },
    onExplore: (run) => { run.imagination = Math.min(run.maxImagination, run.imagination + 5) },
  },
  OCD: {
    apply: () => {},
    detailBonus: true,
  },
  CHILDHOOD_FEAR: {
    apply: () => {},
    combatMultiplier: 2.0,
  },
  LUCKY: {
    apply: () => {},
    diceBonus: 2,
  },
  MEMORY_WEAVER: {
    apply: () => {},
  },
  DREAMWALKER: {
    apply: () => {},
  },
}

// Build TRAITS object by merging JSON data with JS-defined effects
const TRAITS = {}
for (const trait of TRAITS_ARRAY) {
  TRAITS[trait.id] = { ...trait, ...(TRAIT_EFFECTS[trait.id] || { apply: () => {} }) }
}

// 梦境锚点 - 开局选择影响第一层
function getAllAnchors() {
  return DREAM_ANCHORS.map(a => ({ id: a.id, name: a.name, icon: a.icon, desc: a.desc }))
}

function getAnchor(anchorId) {
  return DREAM_ANCHORS.find(a => a.id === anchorId) || null
}

// 获取道具信息
function getItem(itemId) {
  return ITEMS[itemId] || null
}

// 获取所有道具列表
function getAllItems() {
  return Object.values(ITEMS).map(i => ({
    id: i.id,
    name: i.name,
    icon: i.icon,
    desc: i.desc,
    type: i.cursed ? 'cursed' : (i.consumable ? 'consumable' : 'relic'),
  }))
}

// 随机掉落一个道具
function getRandomItemDrop() {
  const keys = Object.keys(ITEMS)
  const key = keys[Math.floor(Math.random() * keys.length)]
  return ITEMS[key]
}

// 加权随机掉落：Common(60%) Consumable, Rare(25%) Relic, Cursed(15%)
function getWeightedRandomItemDrop() {
  const roll = Math.random()
  let pool

  if (roll < 0.6) {
    // Common - consumable items (existing + new consumables)
    pool = Object.values(ITEMS).filter(i => i.consumable === true)
  } else if (roll < 0.85) {
    // Rare - passive relics
    pool = Object.values(ITEMS).filter(i => i.consumable === false && !i.cursed)
  } else {
    // Cursed (15%)
    pool = Object.values(ITEMS).filter(i => i.cursed === true)
  }

  if (pool.length === 0) {
    // Fallback to any item if pool is empty
    const keys = Object.keys(ITEMS)
    return ITEMS[keys[Math.floor(Math.random() * keys.length)]]
  }

  return pool[Math.floor(Math.random() * pool.length)]
}

// 随机获取一个天赋
function getRandomTrait() {
  const keys = Object.keys(TRAITS)
  const key = keys[Math.floor(Math.random() * keys.length)]
  return TRAITS[key]
}

// 获取全部天赋（供前端展示）
function getAllTraits() {
  return Object.values(TRAITS).map(t => ({ id: t.id, name: t.name, icon: t.icon, desc: t.desc }))
}

// 随机获取一个细节
function getRandomDetail(category) {
  const pool = DETAILS[category]
  if (!pool) return ''
  return pool[Math.floor(Math.random() * pool.length)]
}

// 获取一组随机细节（1-3个）
function injectDetails(maxCount) {
  const categories = Object.keys(DETAILS)
  const count = maxCount || (1 + Math.floor(Math.random() * 2)) // 1-2个细节
  const selected = []
  const used = new Set()

  for (let i = 0; i < count; i++) {
    let cat
    do {
      cat = categories[Math.floor(Math.random() * categories.length)]
    } while (used.has(cat))
    used.add(cat)
    selected.push(getRandomDetail(cat))
  }

  return selected
}

// 获取随机NPC性格
function getRandomPersonality() {
  return { ...NPC_PERSONALITIES[Math.floor(Math.random() * NPC_PERSONALITIES.length)] }
}

// 获取随机NPC记忆（30%概率）
function getRandomMemory() {
  if (Math.random() > 0.3) return null
  return NPC_MEMORIES[Math.floor(Math.random() * NPC_MEMORIES.length)]
}

// 生成完整的NPC描述
function generateNpcDescription(basePrompt, existingNpcs) {
  const personality = getRandomPersonality()
  const memory = getRandomMemory()

  let desc = `${personality.name}出现了。${personality.trait}。`

  if (memory) {
    desc += `\n\n${memory}`
  }

  // NPC 记忆延续：如果之前见过同名NPC，加一句认出玩家的话
  if (existingNpcs && existingNpcs.length > 0) {
    const seen = existingNpcs.find(n => n.name === personality.name)
    if (seen) {
      const reunionLines = [
        `${personality.name}看着你，眼中闪过一丝熟悉："又是你？还是另一个你？"`,
        `${personality.name}喃喃自语："我好像记得你...上一次你来的时候..."`,
        `${personality.name}点了点头："你又来了。这次走得比上次远。"`,
        `${personality.name}看着你："老朋友了。这次给你个忠告——别再往下了。"`,
        `${personality.name}微笑："我记得你身上的味道。上次你走得很匆忙。"`,
      ]
      desc += `\n\n${reunionLines[Math.floor(Math.random() * reunionLines.length)]}`
    }
  }

  return {
    description: desc,
    personality,
    memory,
  }
}

// 生成房间细节描述
function generateRoomDetails() {
  const details = injectDetails()
  return details.join('。') + '。'
}

// 环境互动 - 调查细节触发事件
function getInteractionResult(detailText) {
  if (!detailText) return null
  for (const event of INTERACTION_EVENTS) {
    if (detailText.includes(event.keyword)) {
      return event
    }
  }
  // 默认：什么也没发生
  return { keyword: '', result: '你仔细看了看，但什么也没有发生。也许这只是梦境的装饰。', effect: 'none', value: 0 }
}

module.exports = {
  DETAILS,
  NPC_PERSONALITIES,
  NPC_MEMORIES,
  ITEMS,
  getItem,
  getAllItems,
  getRandomItemDrop,
  getWeightedRandomItemDrop,
  DREAM_ANCHORS,
  getAllAnchors,
  getAnchor,
  INTERACTION_EVENTS,
  getInteractionResult,
  TRAITS,
  getRandomTrait,
  getAllTraits,
  getRandomDetail,
  injectDetails,
  getRandomPersonality,
  getRandomMemory,
  generateNpcDescription,
  generateRoomDetails,
}
