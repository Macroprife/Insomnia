/**
 * 游戏引擎 - 串联状态机、AI网关、判定引擎
 * 这是游戏的核心逻辑层
 */

const stateMachine = require('./stateMachine')
const aiGateway = require('./aiGateway')
const judgeEngine = require('./judgeEngine')
const pathSystem = require('./pathSystem')
const pokerEngine = require('./pokerEngine')
const database = require('./database')
const contentPool = require('./contentPool')
const metaProgress = require('./metaProgress')
const { GAME_STATES } = stateMachine

// 内存缓存 + DB 持久化
const sessions = new Map()

// 环境互动 - 调查细节
async function interactDetail(runId, detailText) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  const event = contentPool.getInteractionResult(detailText)
  if (!event) throw new Error('无效互动')

  let description = event.result

  switch (event.effect) {
    case 'heal':
      run.lucidity = Math.min(run.maxLucidity, run.lucidity + event.value)
      break
    case 'imagination':
      run.imagination = Math.min(run.maxImagination, run.imagination + event.value)
      break
    case 'cognition':
      stateMachine.gainCognition(run, event.value)
      break
    case 'item':
      if (!run.items.includes(event.value)) run.items.push(event.value)
      break
  }

  stateMachine.addHistory(run, description)
  autoSave(run)

  return {
    state: run.state,
    type: 'INTERACT_DETAIL',
    description,
    effect: event.effect,
    value: event.value,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
  }
}

// 使用道具
async function useItem(runId, itemId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  const item = contentPool.getItem(itemId)
  if (!item) throw new Error('未知道具')

  // 检查是否拥有
  const itemIndex = run.items.indexOf(itemId)
  if (itemIndex === -1) throw new Error('你没有这个道具')

  let description = ''

  switch (item.effect) {
    case 'heal':
      run.lucidity = Math.min(run.maxLucidity, run.lucidity + item.value)
      description = `${item.name}发出柔和的光芒,你感到意识变得清晰。清醒值恢复了${item.value}点。`
      break
    case 'restore_imagination':
      run.imagination = Math.min(run.maxImagination, run.imagination + item.value)
      description = `${item.name}散发出薄荷的清凉,你的思绪变得活跃。想象力恢复了${item.value}点。`
      break
    case 'gain_cognition':
      stateMachine.gainCognition(run, item.value)
      description = `${item.name}在你手中碎裂,碎片化作金币般的光点。获得${item.value}认知碎片。`
      break
    case 'skip_combat':
      if (run.state === GAME_STATES.COMBAT) {
        run.currentEnemy = null
        stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
        description = `${item.name}捕获了噩梦,战斗结束了。`
      } else {
        description = `${item.name}发出微光,但周围没有噩梦可以捕获。`
        // 不消耗
        return { state: run.state, description, lucidity: run.lucidity, imagination: run.imagination, cognition: run.cognition, items: run.items }
      }
      break
    case 'flee':
      if (run.state === GAME_STATES.COMBAT) {
        run.currentEnemy = null
        stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
        description = `你扔出${item.name},烟雾弥漫,你趁机逃离了战斗。`
      } else {
        description = `${item.name}没有用武之地。`
        return { state: run.state, description, lucidity: run.lucidity, imagination: run.imagination, cognition: run.cognition, items: run.items }
      }
      break
    case 'reveal_npc':
      description = `${item.name}中映出了一段不属于你的记忆。你看到了梦境深处的一角真相。+20认知碎片。`
      stateMachine.gainCognition(run, 20)
      break
    case 'skip_encounter':
      if (run.state === GAME_STATES.ENCOUNTER) {
        stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
        description = `${item.name}照亮了前方,那个身影悄然消散了。`
      } else {
        description = `${item.name}微微发光,但周围没有需要回避的存在。`
        return { state: run.state, description, lucidity: run.lucidity, imagination: run.imagination, cognition: run.cognition, items: run.items }
      }
      break
    case 'heal_both':
      run.lucidity = Math.min(run.maxLucidity, run.lucidity + item.value.hp)
      run.imagination = Math.min(run.maxImagination, run.imagination + item.value.mp)
      description = `${item.name}在你手中化作丝线,缝合了破碎的意识。清醒值+${item.value.hp},想象力+${item.value.mp}。`
      break
    case 'random_boost': {
      const roll = Math.random()
      if (roll < 0.3) {
        stateMachine.applyDamage(run, 20)
        description = `${item.name}旋转落地——反面!一股黑暗的力量涌入你体内。清醒值-20。`
      } else if (roll < 0.6) {
        run.lucidity = Math.min(run.maxLucidity, run.lucidity + 40)
        description = `${item.name}旋转落地——正面!温暖的光芒包裹了你。清醒值+40。`
      } else if (roll < 0.8) {
        stateMachine.gainCognition(run, 80)
        description = `${item.name}旋转落地——正面!碎片如雨般落下。+80认知碎片。`
      } else {
        run.maxLucidity += 10
        run.lucidity += 10
        run.maxImagination += 10
        run.imagination += 10
        description = `${item.name}旋转落地——正面!你感到自己变得更加完整。最大清醒值+10,最大想象力+10。`
      }
      break
    }
    case 'combat_shield':
      run._combatShield = (run._combatShield || 0) + item.value
      description = `${item.name}披在你身上,你变得半透明。下次战斗受到的伤害减半。`
      break
    default:
      throw new Error('未知道具效果')
  }

  // 消耗道具
  if (item.consumable) {
    run.items.splice(itemIndex, 1)
  }

  stateMachine.addHistory(run, description)
  autoSave(run)

  return {
    state: run.state,
    description,
    lucidity: run.lucidity,
    maxLucidity: run.maxLucidity,
    imagination: run.imagination,
    maxImagination: run.maxImagination,
    cognition: run.cognition,
    items: run.items,
  }
}

// 自动保存到DB
function autoSave(run) {
  try {
    database.saveGame(run)
    // 保存最近的历史
    if (run.history && run.history.length > 0) {
      const last = run.history[run.history.length - 1]
      database.saveHistory(run.runId, last.text)
    }
  } catch (e) {
    console.error('自动保存失败:', e.message)
  }
}

// 创建新游戏
function createGame(playerMeta) {
  const run = stateMachine.createNewRun(playerMeta)
  // 应用镜子升级
  try { metaProgress.applyMirrorUpgrades(run) } catch (e) { console.error('镜子升级应用失败:', e.message) }
  sessions.set(run.runId, run)
  autoSave(run)
  return run
}

// 获取游戏状态(内存优先,DB兜底)
function getGame(runId) {
  let run = sessions.get(runId)
  if (!run) {
    run = database.loadGameWithHistory(runId)
    if (run) sessions.set(runId, run)
  }
  return run
}

// 入梦 - 开始探索
async function enterDream(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  // 使用安全的状态转移
  stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
  run.room = 0
  run.roomCount = 0

  // AI 生成第一个房间
  const description = await aiGateway.generate('ENVIRONMENT', { run })
  stateMachine.addHistory(run, description)
  autoSave(run)

  return {
    state: run.state,
    description,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
    items: run.items,
    layer: run.layer,
    room: run.room,
  }
}

// ── 共享探索逻辑 ──
// 处理房间递增、天赋、层级推进、事件概率判定
// 返回 { done, eventType, description?, destinyMoment?, state, ...stats }
// done=true 表示已处理完毕（含固定文本），done=false 表示需要 AI 生成
function buildExploreResult(run) {
  run.room += 1
  run.roomCount += 1

  // 白日做梦天赋：每次探索恢复想象力
  if (run.trait?.onExplore) {
    run.trait.onExplore(run)
  }

  // 层级推进 (梦境罗盘减少阈值)
  const layerAccel = run.items.includes('DREAM_COMPASS') ? 2 : 0
  const LAYER_THRESHOLDS = { 1: 15 - layerAccel, 2: 30 - layerAccel }
  const nextThreshold = LAYER_THRESHOLDS[run.layer]
  if (nextThreshold && run.roomCount >= nextThreshold && run.layer < 3) {
    run.layer += 1
    run.room = 0
    const layerNames = { 2: '集体意识', 3: '黑质深渊' }
    const description = `【下沉】

你感到脚下的地面开始软化，意识在向下沉降。周围的一切变得模糊、遥远...当你再次看清时，你已经进入了第${run.layer}层梦境——${layerNames[run.layer] || '未知深渊'}。空气变得${run.layer === 2 ? '厚重，带着古老的回响' : '稀薄，像真空一样寂静'}。`
    stateMachine.addHistory(run, description)
    return {
      done: true, state: run.state, eventType: 'LAYER_TRANSITION', type: 'ENVIRONMENT',
      description, lucidity: run.lucidity, maxLucidity: run.maxLucidity,
      imagination: run.imagination, maxImagination: run.maxImagination,
      cognition: run.cognition, items: run.items, layer: run.layer, room: run.room,
    }
  }

  // 随机事件触发
  const eventRoll = Math.random()
  let eventType = 'ENVIRONMENT'
  const combatBonus = (run.layer === 1 && run.anchor?.modifier?.combatChance) || 0

  // 机遇点
  if (pathSystem.shouldTriggerDestiny(run.roomCount, run.lastDestinyRoom)) {
    eventType = 'DESTINY'
    stateMachine.safeTransition(run, GAME_STATES.CHOICE)
    const moment = pathSystem.getRandomDestinyMoment()
    const description = `【${moment.title}】\n\n${moment.description}`
    stateMachine.addHistory(run, description)
    return {
      done: true, state: run.state, eventType, description, destinyMoment: moment,
      lucidity: run.lucidity, maxLucidity: run.maxLucidity,
      imagination: run.imagination, maxImagination: run.maxImagination,
      cognition: run.cognition, items: run.items, layer: run.layer, room: run.room,
    }
  }

  // 8% 概率遇到赌坊
  if (eventRoll < 0.08 && run.room > 2 && run.cognition >= 20) {
    eventType = 'POKER'
    stateMachine.safeTransition(run, GAME_STATES.POKER)
    const description = '【赌坊】\n\n一扇霓虹闪烁的门出现在走廊尽头。推开门,里面是一张绿色的牌桌,一个模糊的身影已经坐在对面,手中洗着一副牌。\n\n“来一把?最低20认知碎片。”'
    stateMachine.addHistory(run, description)
    return {
      done: true, state: run.state, eventType, description,
      lucidity: run.lucidity, maxLucidity: run.maxLucidity,
      imagination: run.imagination, maxImagination: run.maxImagination,
      cognition: run.cognition, items: run.items, layer: run.layer, room: run.room,
    }
  }

  // 遭遇/战斗
  if (eventRoll < 0.25 + combatBonus && run.room > 1) {
    eventType = 'ENCOUNTER'
    stateMachine.safeTransition(run, GAME_STATES.ENCOUNTER)
  } else if (eventRoll < 0.4 + combatBonus && run.room > 2) {
    eventType = 'COMBAT'
    stateMachine.safeTransition(run, GAME_STATES.COMBAT)
  }

  // 战斗固定文本
  if (eventType === 'COMBAT') {
    const description = '【梦魇出现了!周围的空气变得凝重,你感到一股寒意...】\n\n输入动作:攻击 / 防御 / 想象 / 逃跑'
    stateMachine.addHistory(run, description)
    return {
      done: true, state: run.state, eventType, description,
      lucidity: run.lucidity, maxLucidity: run.maxLucidity,
      imagination: run.imagination, maxImagination: run.maxImagination,
      cognition: run.cognition, items: run.items, layer: run.layer, room: run.room,
    }
  }

  // 需要 AI 生成（ENVIRONMENT / ENCOUNTER）
  return {
    done: false, state: run.state, eventType,
    lucidity: run.lucidity, maxLucidity: run.maxLucidity,
    imagination: run.imagination, maxImagination: run.maxImagination,
    cognition: run.cognition, items: run.items, layer: run.layer, room: run.room,
  }
}

// 探索下一个房间(状态变更 + AI生成)
async function exploreNext(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')
  if (run.state !== GAME_STATES.EXPLORING) throw new Error('当前状态不允许探索')

  const base = buildExploreResult(run)
  if (base.done) {
    autoSave(run)
    return base
  }

  // AI 生成
  let description
  if (base.eventType === 'ENCOUNTER') {
    description = await aiGateway.generate('ENCOUNTER', {
      run,
      scene: run.history[run.history.length - 1]?.text || '',
    })
    const npcName = description.match(/^([^出现了。]+)/)?.[1] || '未知NPC'
    if (!run.npcsEncountered) run.npcsEncountered = []
    run.npcsEncountered.push({ name: npcName, room: run.room })
  } else {
    description = await aiGateway.generate('ENVIRONMENT', { run })
    // 掉落道具（房间3之后，加权掉落）
    const dropChance = 0.15 + (run._mirrorLuckBonus || 0)
    const noDrops = run.items.includes('WEIGHTLESS_FEATHER') // 失重羽毛：无法获得掉落
    if (!noDrops && run.room > 3 && Math.random() < dropChance && run.items.length < 5) {
      const drop = contentPool.getWeightedRandomItemDrop()
      if (!run.items.includes(drop.id)) {
        run.items.push(drop.id)
        description += `\n\n你发现了【${drop.icon} ${drop.name}】——${drop.desc}`
      }
    }
    // 流血的时钟：每3个房间扣血
    if (run.items.includes('BLEEDING_CLOCK')) {
      const clock = contentPool.getItem('BLEEDING_CLOCK')
      if (clock && run.roomCount % clock.value.interval === 0) {
        stateMachine.applyDamage(run, clock.value.drain)
        description += `\n\n流血的时钟滴答作响，你感到意识模糊了...清醒值-${clock.value.drain}`
      }
    }
  }

  stateMachine.addHistory(run, description)
  autoSave(run)
  return { ...base, description }
}

// 探索下一个房间(仅状态变更,不生成AI文本,用于流式输出)
function exploreNextState(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')
  if (run.state !== GAME_STATES.EXPLORING) throw new Error('当前状态不允许探索')

  return buildExploreResult(run)
}

// 处理玩家输入(自由输入框)
/**
 * 处理玩家输入 - 仅状态变更,不生成 AI 文本
 * 供流式路由使用,返回 AI 需要的动作类型和上下文
 */
async function handlePlayerInputState(runId, input) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  // 辅助:给返回值注入 max stats
  const withMax = (obj) => ({
    ...obj,
    maxLucidity: obj.maxLucidity ?? run.maxLucidity,
    maxImagination: obj.maxImagination ?? run.maxImagination,
  })

  const parsed = judgeEngine.parsePlayerAction(input)

  switch (parsed.type) {
    case 'SANITY_BREAK': {
      stateMachine.applyDamage(run, 15)
      autoSave(run)
      return withMax({
        state: run.state,
        type: 'SANITY_BREAK',
        lucidity: run.lucidity,
        imagination: run.imagination,
        cognition: run.cognition,
        playerInput: input,
      })
    }

    case 'COMBAT': {
      if (!run.currentEnemy) {
        run.currentEnemy = {
          tier: run.layer,
          hp: 30 + run.layer * 20,
          maxHp: 30 + run.layer * 20,
        }
      }
      const result = judgeEngine.combatCheck(run, parsed.action, run.currentEnemy)

      if (result.damageToPlayer > 0) {
        let dmg = result.damageToPlayer
        // 暗影斗篷：伤害减半
        if (run._combatShield && run._combatShield > 0) {
          dmg = Math.ceil(dmg * (1 - run._combatShield))
          run._combatShield = 0 // 一次性
        }
        // 镜子升级减伤
        if (run._mirrorDamageReduction) {
          dmg = Math.ceil(dmg * (1 - run._mirrorDamageReduction))
        }
        stateMachine.applyDamage(run, dmg)
        result.damageToPlayer = dmg
      }
      if (result.damageToEnemy > 0) {
        run.currentEnemy.hp = Math.max(0, run.currentEnemy.hp - result.damageToEnemy)
      }

      // 逃跑成功:直接结束战斗
      if (result.effect === 'FLEE') {
        run.currentEnemy = null
        stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
        autoSave(run)
        return withMax({
          state: run.state,
          type: 'COMBAT',
          effect: 'FLEE',
          lucidity: run.lucidity,
          imagination: run.imagination,
          cognition: run.cognition,
          damageToPlayer: 0,
          enemyDefeated: false,
          enemyHp: 0,
          playerInput: input,
          combatResult: result,
          fled: true,
        })
      }

      if (run.currentEnemy.hp <= 0) {
        let reward = 20 + Math.floor(Math.random() * 30)
        if (run.layer === 1 && run.anchor?.modifier?.cognitionBonus) {
          reward = Math.floor(reward * (1 + run.anchor.modifier.cognitionBonus))
        }
        stateMachine.gainCognition(run, reward)
        stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
        run.currentEnemy = null
        if (!run._defeatedCount) run._defeatedCount = 0
        run._defeatedCount++
      }

      autoSave(run)

      // 死亡检查:清醒值归零,直接惊醒
      if (run.lucidity <= 0) {
        return withMax({
          state: run.state,
          type: 'AWAKENING',
          lucidity: 0,
          imagination: run.imagination,
          cognition: run.cognition,
          damageToPlayer: result.damageToPlayer,
          enemyDefeated: false,
          enemyHp: run.currentEnemy ? run.currentEnemy.hp : 0,
          playerInput: input,
          died: true,
        })
      }

      return withMax({
        state: run.state,
        type: 'COMBAT',
        effect: result.effect,
        lucidity: run.lucidity,
        imagination: run.imagination,
        cognition: run.cognition,
        damageToPlayer: result.damageToPlayer,
        enemyDefeated: run.currentEnemy === null,
        enemyHp: run.currentEnemy ? run.currentEnemy.hp : 0,
        playerInput: input,
        combatResult: result,
      })
    }

    case 'EXPLORE': {
      if (run.state === GAME_STATES.EXPLORING) {
        const result = exploreNextState(runId)
        // 映射 eventType → type,让路由知道该用什么 AI prompt
        if (result.eventType === 'ENCOUNTER') result.type = 'ENCOUNTER'
        else if (result.eventType === 'COMBAT') result.type = 'COMBAT'
        else result.type = 'ENVIRONMENT'
        return result
      }
      return withMax({
        state: run.state,
        type: 'ENVIRONMENT',
        lucidity: run.lucidity,
        imagination: run.imagination,
        cognition: run.cognition,
      })
    }

    case 'INTERACT': {
      return withMax({
        state: run.state,
        type: 'ENCOUNTER',
        lucidity: run.lucidity,
        imagination: run.imagination,
        cognition: run.cognition,
        scene: run.history[run.history.length - 1]?.text || '',
      })
    }

    case 'USE_ITEM': {
      // 尝试使用第一个可用道具
      if (run.items.length === 0) {
        return withMax({
          state: run.state,
          type: 'ENVIRONMENT',
          lucidity: run.lucidity,
          imagination: run.imagination,
          cognition: run.cognition,
          noItem: true,
        })
      }
      const itemId = run.items[0]
      const itemResult = await useItem(runId, itemId)
      return withMax({
        state: itemResult.state,
        type: 'ITEM_USED',
        description: itemResult.description,
        lucidity: itemResult.lucidity,
        imagination: itemResult.imagination,
        cognition: itemResult.cognition,
        items: itemResult.items,
      })
    }

    default: {
      autoSave(run)
      return withMax({
        state: run.state,
        type: 'ENVIRONMENT',
        lucidity: run.lucidity,
        imagination: run.imagination,
        cognition: run.cognition,
      })
    }
  }
}

// 惊醒结算
async function awaken(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  // 根据路径生成结局
  let description
  if (run.primaryPath) {
    description = pathSystem.generateEnding(run)
  } else {
    description = await aiGateway.generate('AWAKENING', { run })
  }

  const summary = {
    layers: run.layer,
    rooms: run.roomCount,
    cognition: run.cognition,
    items: run.items,
    primaryPath: run.primaryPath || '无',
    pathCount: run.paths?.length || 0,
  }

  // 更新 Meta 进度 + 梦境记忆结算
  let settleResult = null
  try {
    database.updateMeta(run)
    settleResult = metaProgress.settleRun(run)
  } catch (e) { console.error('Meta更新失败:', e.message) }

  // 使用安全的状态转移
  stateMachine.safeTransition(run, GAME_STATES.AWAKENING)

  // 清理会话
  sessions.delete(runId)
  try { database.deleteGame(runId) } catch (e) {}

  return {
    state: run.state,
    description,
    summary,
    settle: settleResult,
  }
}

// 选项系统(固定选项)
async function handleChoice(runId, choiceIndex, options) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  // 服务端安全校验:忽略客户端传入的 options,使用服务端预定义选项
  // 防止客户端伪造 { effect: 'cognition', value: 999999 } 刷分
  const safeOptions = run._pendingOptions || options
  const chosen = safeOptions[choiceIndex]
  if (!chosen) throw new Error('无效选项')

  // 只允许安全的效果类型和数值范围
  const SAFE_EFFECTS = {
    damage: { min: 0, max: 50 },
    heal: { min: 0, max: 50 },
    imagination: { min: 0, max: 30 },
    item: { validate: (v) => typeof v === 'string' && v.length < 50 },
    cognition: { min: 0, max: 100 },
  }

  const effect = SAFE_EFFECTS[chosen.effect]
  if (!effect) throw new Error('无效效果类型')
  if (effect.min !== undefined && (chosen.value < effect.min || chosen.value > effect.max)) {
    throw new Error('数值超出安全范围')
  }
  if (effect.validate && !effect.validate(chosen.value)) {
    throw new Error('参数校验失败')
  }

  // 根据选项类型处理
  if (chosen.effect === 'damage') {
    stateMachine.applyDamage(run, chosen.value)
  } else if (chosen.effect === 'heal') {
    run.lucidity = Math.min(run.maxLucidity, run.lucidity + chosen.value)
  } else if (chosen.effect === 'imagination') {
    run.imagination = Math.min(run.maxImagination, run.imagination + chosen.value)
  } else if (chosen.effect === 'item') {
    stateMachine.addItem(run, chosen.value)
  } else if (chosen.effect === 'cognition') {
    stateMachine.gainCognition(run, chosen.value)
  }

  stateMachine.addHistory(run, chosen.narrative || chosen.text)
  autoSave(run)

  return {
    state: run.state,
    description: chosen.narrative || chosen.text,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
    items: run.items,
  }
}

// 命运抉择
async function handleDestinyChoice(runId, choiceIndex, destinyMoment) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  const choice = destinyMoment.choices[choiceIndex]
  if (!choice) throw new Error('无效选择')

  // 应用路径加成
  pathSystem.applyPathChoice(run, choice)

  // 记录叙事
  stateMachine.addHistory(run, choice.narrative)

  // 使用安全的状态转移
  stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
  autoSave(run)

  return {
    state: run.state,
    type: 'DESTINY',
    description: choice.narrative,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
    items: run.items,
    primaryPath: run.primaryPath,
    paths: run.paths,
  }
}

// 赌坊 - 扑克比大小
async function playPoker(runId, bet) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')
  if (run.state !== GAME_STATES.POKER) throw new Error('当前不在赌坊')

  const validBets = [20, 50, 100]
  if (!validBets.includes(bet)) throw new Error('无效赌注,可选: 20/50/100')
  if (run.cognition < bet) throw new Error('认知碎片不足')

  const result = pokerEngine.playRound(bet, runId)

  // 应用结果(含路径加成)
  const multiplier = run.cognitionMultiplier || 1
  if (result.result > 0) {
    const boostedReward = Math.floor(result.reward * multiplier)
    stateMachine.gainCognition(run, boostedReward)
    result.reward = boostedReward
  } else if (result.result < 0) {
    run.cognition = Math.max(0, run.cognition + result.reward) // reward is negative
  }

  const narrative = `${result.npc.name}的牌:${result.npc.allCards} → 最佳:${result.npc.display}(${result.npc.hand.name})\n你的牌:${result.player.allCards} → 最佳:${result.player.display}(${result.player.hand.name})\n\n${result.dialogue}`
  stateMachine.addHistory(run, narrative)

  // 打完一局自动回到探索状态,避免卡在赌坊
  stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
  autoSave(run)

  // 处理签名物品掉落
  let itemsUpdated = false
  if (result.droppedItem) {
    if (!run.items.includes(result.droppedItem.id)) {
      run.items.push(result.droppedItem.id)
      itemsUpdated = true
    }
  }

  return {
    state: run.state,
    type: 'POKER',
    result: result.result,
    playerCards: result.player.display,
    playerHand: result.player.hand.name,
    playerAllCards: result.player.allCards,
    npcCards: result.npc.display,
    npcHand: result.npc.hand.name,
    npcAllCards: result.npc.allCards,
    npcName: result.npc.name,
    npcIcon: result.npc.icon,
    npcPersonality: result.npc.personality,
    npcId: result.npcId,
    reward: result.reward,
    dialogue: result.dialogue,
    description: narrative,
    isRematch: result.isRematch,
    droppedItem: result.droppedItem,
    itemsUpdated,
    items: run.items,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
  }
}

// 离开赌坊
async function leavePoker(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')
  // 使用安全的状态转移
  stateMachine.safeTransition(run, GAME_STATES.EXPLORING)
  autoSave(run)
  return {
    state: run.state,
    description: '你推开赌坊的门,回到了梦境的走廊中。',
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
  }
}

// 吃汉堡 - 梦境变得抽象
async function eatBurger(runId) {
  const run = getGame(runId)
  if (!run) throw new Error('游戏不存在')

  // 汉堡冷却机制:每3个房间才能吃一次
  if (!run._lastBurgerRoom) run._lastBurgerRoom = -999
  const roomDiff = run.room - run._lastBurgerRoom
  if (roomDiff < 3) {
    return {
      state: run.state,
      type: 'BURGER',
      description: `你刚吃过汉堡,肚子里还撑着。再走${3 - roomDiff}个房间再说吧。`,
      lucidity: run.lucidity,
      imagination: run.imagination,
      cognition: run.cognition,
    }
  }

  // 每局最多吃5次汉堡
  if (!run._burgerCount) run._burgerCount = 0
  if (run._burgerCount >= 5) {
    return {
      state: run.state,
      type: 'BURGER',
      description: '你吃汉堡吃太多了,现在看到汉堡就想吐。梦境拒绝再给你汉堡。',
      lucidity: run.lucidity,
      imagination: run.imagination,
      cognition: run.cognition,
    }
  }

  run._lastBurgerRoom = run.room
  run._burgerCount++

  // 汉堡效果:随机一个buff或debuff
  const effects = [
    { type: 'heal', value: 15, desc: '清醒值恢复了15点。汉堡的温暖让你感到安心。' },
    { type: 'imagination', value: 10, desc: '想象力恢复了10点。汉堡里的酱汁似乎有魔力。' },
    { type: 'damage', value: 10, desc: '清醒值下降了10点。汉堡里夹的是什么?你不敢想。' },
    { type: 'cognition', value: 30, desc: '获得30认知碎片。汉堡的面包屑变成了金币。' },
    { type: 'nothing', value: 0, desc: '什么也没发生。但你确实吃饱了。' },
  ]
  const effect = effects[Math.floor(Math.random() * effects.length)]

  // 应用效果
  switch (effect.type) {
    case 'heal':
      run.lucidity = Math.min(run.maxLucidity, run.lucidity + effect.value)
      break
    case 'imagination':
      run.imagination = Math.min(run.maxImagination, run.imagination + effect.value)
      break
    case 'damage':
      stateMachine.applyDamage(run, effect.value)
      break
    case 'cognition':
      stateMachine.gainCognition(run, effect.value)
      break
  }

  // 抽象场景描述
  const scenes = [
    '你咬下汉堡的瞬间,整个赌坊开始融化。牌桌变成了流淌的彩虹,扑克牌像蝴蝶一样飞舞。NPC们变成了巨大的汉堡包,正在互相打牌。',
    '汉堡的味道在舌尖炸开--是像素味的。你低头看自己的手,发现手指变成了薯条。赌坊的墙壁开始播放8-bit音乐。',
    '你咀嚼着汉堡,发现每一口都尝到不同的情绪。第一口是童年的快乐,第二口是青春期的尴尬,第三口是某个你忘记的梦。',
    '汉堡吃完了。你打了一个嗝,那个嗝变成了一个小小的黑洞,把赌桌上的筹码全部吸了进去。NPC鼓掌。',
    '你咬了一口汉堡,发现自己能听到扑克牌的心跳声。每张牌都在窃窃私语,告诉你它想被翻开。',
    '汉堡的包装纸上写着一行字:"警告:食用后可能看见第四面墙。"你抬头,发现赌坊的天花板上确实有一面墙在看着你。',
    '你吃汉堡的动作被NPC看到了。穿旗袍的女鬼愣住了,然后从虚空中掏出一个更大的汉堡开始啃。你们对视,默契地点头。',
    '汉堡里的生菜突然活了过来,从你手中挣脱,在赌桌上组建了一个微型文明。它们开始用筹码建造金字塔。',
  ]
  const scene = scenes[Math.floor(Math.random() * scenes.length)]

  const description = `${scene}\n\n${effect.desc}`
  stateMachine.addHistory(run, description)
  autoSave(run)

  return {
    state: run.state,
    type: 'BURGER',
    description,
    lucidity: run.lucidity,
    imagination: run.imagination,
    cognition: run.cognition,
  }
}

module.exports = {
  createGame,
  getGame,
  enterDream,
  exploreNext,
  exploreNextState,
  handlePlayerInputState,
  handleChoice,
  handleDestinyChoice,
  interactDetail,
  playPoker,
  leavePoker,
  eatBurger,
  useItem,
  awaken,
}
