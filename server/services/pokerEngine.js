/**
 * 七张牌选五张（德州扑克式）引擎
 * 两副牌(104张)，发7张选最佳5张，德州扑克牌型大小
 *
 * NPC 人格化系统 v2.0
 */

const SUITS = ['♠', '♥', '♦', '♣']
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

// 牌型等级（越大越强）
const HAND_RANKS = {
  HIGH_CARD: 0,
  ONE_PAIR: 1,
  TWO_PAIR: 2,
  THREE_OF_KIND: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  FOUR_OF_KIND: 7,
  STRAIGHT_FLUSH: 8,
  ROYAL_FLUSH: 9,
}

const HAND_NAMES = {
  0: '高牌',
  1: '一对',
  2: '两对',
  3: '三条',
  4: '顺子',
  5: '同花',
  6: '葫芦',
  7: '四条',
  8: '同花顺',
  9: '皇家同花顺',
}

// ═══════════════════════════════════════════════
// NPC 人格化配置
// ═══════════════════════════════════════════════

const POKER_NPCS = [
  {
    id: 'qipao_ghost',
    name: '穿旗袍的女鬼',
    icon: '👻',
    personality: '优雅但致命',
    description: '一位身着血色旗袍的女鬼，指尖夹着袅袅香烟，眼中带着玩味。',
    winLines: [
      '"你的运气到此为止了。" 她吐出一缕烟圈。',
      '"谢谢你的碎片，下次再来。" 她轻笑。',
      '"牌桌上，优雅比运气更重要。" 她慢慢收走筹码。',
      '"我就喜欢你这种不服气的表情。" 她端起茶杯。',
    ],
    loseLines: [
      '"哦？有意思。" 她挑眉，烟灰轻轻弹落。',
      '"看来你比我想象的要狡猾。" 她眯起眼。',
      '"这一局...是你赢了。" 她微微颔首。',
      '"好久没遇到值得认真对待的对手了。"',
    ],
    tieLines: [
      '"平手？这在赌坊可不常见。" 她饶有兴致。',
      '"势均力敌，这才有趣。" 她重新洗牌。',
    ],
    rematchWinLines: [
      '"又是你呀。上次教你的还不够？" 她似笑非笑。',
      '"老朋友了——但我不会手下留情的。" 她轻轻叩击桌面。',
    ],
    rematchLoseLines: [
      '"进步了。你在梦里学到了不少东西。" 她赞许地点头。',
      '"第二次了，你确实有天赋。" 她收起折扇。',
    ],
    rematchTieLines: [
      '"又一次平手。我们真是棋逢对手。" 她低声笑道。',
      '"你开始懂我了。这是一件危险的事。"',
    ],
    signatureItem: { id: 'DEMON_FAN', icon: '🪭', name: '女鬼的折扇', chance: 0.15 },
    bluffChance: 0.3,
    betStyle: 'conservative',
  },
  {
    id: 'jester',
    name: '小丑',
    icon: '🤡',
    personality: '疯狂的赌徒',
    description: '满脸油彩的小丑咧嘴大笑，笑声在空荡的赌厅里回荡。他的眼睛里闪烁着疯狂的光芒。',
    winLines: [
      '"哈哈哈！我就知道！" 小丑疯狂大笑，帽子上的铃铛叮当作响。',
      '"运气？不不不，这叫命运！" 他抓着一把筹码撒向空中。',
      '"你的表情！太精彩了！让我画下来！" 他从口袋里掏出一支画笔。',
      '"当你和疯子赌博，你已经输了。" 他舔了舔嘴唇。',
    ],
    loseLines: [
      '"嘻嘻...嘻嘻嘻嘻...有趣..." 他的笑容没有消失，反而更大了。',
      '"输？输是什么？我不认识这个词！" 他又开了一瓶酒。',
      '"再来！再来！游戏还没有结束！" 他急切地拍打桌子。',
      '"你让我很兴奋。你真的让我很兴奋。" 他的手指在颤抖。',
    ],
    tieLines: [
      '"平局？命运在跟我们开玩笑！" 他狂笑不止。',
      '"妙啊！我们打成了平手！多美妙！" 他兴奋地转了个圈。',
    ],
    rematchWinLines: [
      '"回来找我了？你真是个小可怜！" 他咯咯笑。',
      '"上次的教训还不够深刻吗？那我们再来一次！" 他搓着手。',
    ],
    rematchLoseLines: [
      '"你打败我了！真的打败我了！" 他嚎叫，分不清是哭是笑。',
      '"你是第一个让我紧张的人。我们做朋友吧！" 他伸出油彩斑驳的手。',
    ],
    rematchTieLines: [
      '"又是平局？我们是不是灵魂伴侣？" 他夸张地捂住胸口。',
      '"我越来越喜欢你了，真的。" 他歪着头，笑容诡异。',
    ],
    signatureItem: { id: 'JESTER_MASK', icon: '🎭', name: '小丑的微笑面具', chance: 0.12 },
    bluffChance: 0.65,
    betStyle: 'aggressive',
  },
  {
    id: 'time_old_man',
    name: '时间老人',
    icon: '⏳',
    personality: '智慧的旁观者',
    description: '一位白胡子的老人，面容如古树般沧桑。他的牌桌上放着一座停止的沙漏。',
    winLines: [
      '"年轻人，时间从不撒谎。" 他平静地将筹码收入袋中。',
      '"你的焦急写在脸上了。" 他慢悠悠地喝了口茶。',
      '"这一局，我给过你机会的。" 他闭上眼，微微摇头。',
      '"牌品如人品，你的牌不错，但还不够。" 他展开一把旧扇子。',
    ],
    loseLines: [
      '"嗯...这个结果，我早看到了。" 他微微睁开眼。',
      '"长江后浪推前浪。" 他发出一声悠长的叹息。',
      '"你的锋芒，让我想起了年轻时的自己。" 他露出怀念的神色。',
      '"时运流转，总有新人胜旧人。" 他缓缓点头。',
    ],
    tieLines: [
      '"命运让我们在这张牌桌上相遇，并不想分出胜负。" 他意味深长。',
      '"真正的对手，是势均力敌的。" 他微笑。',
    ],
    rematchWinLines: [
      '"又见面了，你还是那么急躁。" 他缓缓摩挲着拐杖。',
      '"同一块石头不会绊倒你两次——但你会。" 他轻叹。',
    ],
    rematchLoseLines: [
      '"士别三日，刮目相看。" 他真诚地微笑。',
      '"你在成长。不只是在牌技上。" 他眼中闪过一丝赞许。',
    ],
    rematchTieLines: [
      '"我们的缘分还不止于此。" 他翻过一张底牌。',
      '"命运不愿让我们中任何一人受伤。" 他收起沙漏。',
    ],
    signatureItem: { id: 'BROKEN_HOURGLASS', icon: '⌛', name: '静止的沙漏', chance: 0.10 },
    bluffChance: 0.15,
    betStyle: 'conservative',
  },
  {
    id: 'two_face',
    name: '双面人',
    icon: '🎭',
    personality: '不可预测的变脸者',
    description: '他的一半脸在哭，一半脸在笑。每次眨眼，表情就会互换。没有人知道他下一秒会做什么。',
    winLines: [
      '哭的那半边脸说："唉，赢了你，我也很难过。"',
      '笑的那半边脸说："看到了吗？这就是实力的差距！" 他左右换脸。',
      '"你以为你在跟我赌博？你在跟我的两面赌博。" 他轮流看着你。',
      '"输给我不丢人——反正你也不知道坐在对面的是谁。" 他咯咯笑道。',
    ],
    loseLines: [
      '"哈哈哈哈——" 笑着，"——呜呜呜呜——" 哭着，"——不玩了。" 他收起表情。',
      '"你赢了左边的我，但右边的我不服！" 他的一只眼在流泪，一只在发光。',
      '"有趣...你真的很有趣..." 他的双脸同时说出不同语调的同一句话。',
      '"你知道吗？有时候输了反而让人安心。" 哭脸说，笑脸点头。',
    ],
    tieLines: [
      '哭脸："平局。" 笑脸:"快乐！" 一起说:"我们达成了共识！"',
      '"我就知道会这样。不，我不知道。不，我知道。" 他自问自答。',
    ],
    rematchWinLines: [
      '"你回来了，而我依然是两个人。" 两张脸同时开口。',
      '"老朋友——让我用两张面孔欢迎你：哭脸说欢迎，笑脸说再来。"',
    ],
    rematchLoseLines: [
      '"你打败了我一次，又打败了我第二次..." 哭脸说。',
      '笑脸说："这是我有生以来最快乐的一次失败！"',
    ],
    rematchTieLines: [
      '"第二次平局...我们可以做一辈子的对手。" 两张脸同时微笑。',
      '"命运认为我们很般配。你同意吗？" 两张脸一起问。',
    ],
    signatureItem: { id: 'TWO_FACES_COIN', icon: '🪙', name: '善恶双面币', chance: 0.12 },
    bluffChance: 0.45,
    betStyle: 'normal',
  },
  {
    id: 'shadow_gambler',
    name: '影子赌徒',
    icon: '🌑',
    personality: '神秘的暗影猎手',
    description: '没有实体，只有一团人形阴影。他的声音从四面八方传来，筹码在黑暗中无声滑行。',
    winLines: [
      '黑暗中传来低语："你看到的...只是我想让你看到的。"',
      '"赌桌上的影子，比你想象的更深。" 筹码消失在黑暗中。',
      '"你已经很优秀了——只是还不够优秀。" 声音从你的背后传来。',
      '"你的牌，我看得一清二楚。" 阴影轻轻晃动。',
    ],
    loseLines: [
      '阴影微微变形："...有趣。非常有趣。"',
      '"你击败的，不过是我的一个影子。" 暗影如水波般波动。',
      '"你是第一个看穿我的人。" 声音中带着难得的认真。',
      '"筹码归你了。但我记住你了。" 阴影缓缓退后。',
    ],
    tieLines: [
      '"影子与实体，无法分出胜负。" 阴影一分为二，又合二为一。',
      '"平局是最好的结果——它让你猜不透我。" 一声轻笑。',
    ],
    rematchWinLines: [
      '"你果然回来了。影子从不欺骗自己。" 阴影在你脚下蔓延。',
      '"上次的交手教会了你什么？什么也没教会。" 声音带着嘲讽。',
    ],
    rematchLoseLines: [
      '"第二次...你已经快要触碰到真相了。" 阴影的声音轻柔了许多。',
      '"能被同一个人打败两次——这是宿命吗。" 暗影微微颤动。',
    ],
    rematchTieLines: [
      '"第二次平局。我开始期待第三次了。" 阴影旋转着远去又归来。',
      '"你和我，像光和影一样不可分割。" 声音重合又分散。',
    ],
    signatureItem: { id: 'SHADOW_SHARD', icon: '🖤', name: '暗影碎片', chance: 0.13 },
    bluffChance: 0.5,
    betStyle: 'aggressive',
  },
]

// 存储每个进行中的 NPC 对局状态（记忆、计数器等）
// 结构: { runId: { npcId: { encounterCount, lastResult } } }
const npcMemoryStore = new Map()

// ═══════════════════════════════════════════════
// 核心牌局引擎（不变）
// ═══════════════════════════════════════════════

function createDeck() {
  const deck = []
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ suit, rank, deckId: d })
      }
    }
  }
  return deck
}

function shuffleDeck(deck) {
  const arr = [...deck]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function rankValue(rank) {
  return RANKS.indexOf(rank)
}

function evaluateHand(cards) {
  if (cards.length !== 5) return { rank: -1, name: '无效', kickers: [] }

  const values = cards.map(c => rankValue(c.rank)).sort((a, b) => b - a)
  const suits = cards.map(c => c.suit)

  const isFlush = suits.every(s => s === suits[0])

  let isStraight = false
  let straightHigh = values[0]

  if (values[0] - values[4] === 4 && new Set(values).size === 5) {
    isStraight = true
  }
  if (values[0] === 12 && values[1] === 3 && values[2] === 2 && values[3] === 1 && values[4] === 0) {
    isStraight = true
    straightHigh = 3
  }

  const countMap = {}
  for (const v of values) {
    countMap[v] = (countMap[v] || 0) + 1
  }
  const counts = Object.entries(countMap)
    .map(([v, c]) => ({ value: parseInt(v), count: c }))
    .sort((a, b) => b.count - a.count || b.value - a.value)

  if (isFlush && isStraight) {
    if (straightHigh === 12) {
      return { rank: HAND_RANKS.ROYAL_FLUSH, name: '皇家同花顺', kickers: [12] }
    }
    return { rank: HAND_RANKS.STRAIGHT_FLUSH, name: '同花顺', kickers: [straightHigh] }
  }

  if (counts[0].count === 4) {
    return { rank: HAND_RANKS.FOUR_OF_KIND, name: '四条', kickers: [counts[0].value, counts[1].value] }
  }

  if (counts[0].count === 3 && counts[1].count === 2) {
    return { rank: HAND_RANKS.FULL_HOUSE, name: '葫芦', kickers: [counts[0].value, counts[1].value] }
  }

  if (isFlush) {
    return { rank: HAND_RANKS.FLUSH, name: '同花', kickers: values }
  }

  if (isStraight) {
    return { rank: HAND_RANKS.STRAIGHT, name: '顺子', kickers: [straightHigh] }
  }

  if (counts[0].count === 3) {
    return { rank: HAND_RANKS.THREE_OF_KIND, name: '三条', kickers: [counts[0].value, ...counts.slice(1).map(c => c.value)] }
  }

  if (counts[0].count === 2 && counts[1].count === 2) {
    const pairs = counts.filter(c => c.count === 2).map(c => c.value).sort((a, b) => b - a)
    const kicker = counts.find(c => c.count === 1)?.value ?? 0
    return { rank: HAND_RANKS.TWO_PAIR, name: '两对', kickers: [...pairs, kicker] }
  }

  if (counts[0].count === 2) {
    return { rank: HAND_RANKS.ONE_PAIR, name: '一对', kickers: [counts[0].value, ...counts.slice(1).map(c => c.value)] }
  }

  return { rank: HAND_RANKS.HIGH_CARD, name: '高牌', kickers: values }
}

function compareHands(playerHand, npcHand) {
  if (playerHand.rank !== npcHand.rank) {
    return playerHand.rank > npcHand.rank ? 1 : -1
  }
  for (let i = 0; i < Math.min(playerHand.kickers.length, npcHand.kickers.length); i++) {
    if (playerHand.kickers[i] !== npcHand.kickers[i]) {
      return playerHand.kickers[i] > npcHand.kickers[i] ? 1 : -1
    }
  }
  return 0
}

function findBestHand(cards) {
  if (cards.length < 5) return { rank: -1, name: '无效', kickers: [] }

  const combinations = getCombinations(cards, 5)
  let bestHand = null

  for (const combo of combinations) {
    const hand = evaluateHand(combo)
    if (!bestHand || compareHands(hand, bestHand) > 0) {
      bestHand = hand
    }
  }

  return bestHand
}

function getCombinations(arr, k) {
  const result = []
  const indices = Array.from({ length: k }, (_, i) => i)
  while (true) {
    result.push(indices.map(i => arr[i]))
    let i = k - 1
    while (i >= 0 && indices[i] === i + arr.length - k) i--
    if (i < 0) break
    indices[i]++
    for (let j = i + 1; j < k; j++) indices[j] = indices[j - 1] + 1
  }
  return result
}

function formatCards(cards) {
  return cards.map(c => `${c.rank}${c.suit}`).join(' ')
}

function dealAndEvaluate(deck) {
  const cards = deck.splice(0, 7)
  const bestHand = findBestHand(cards)
  const combinations = getCombinations(cards, 5)
  let bestCards = cards.slice(0, 5)
  for (const combo of combinations) {
    const hand = evaluateHand(combo)
    if (compareHands(hand, bestHand) === 0) {
      bestCards = combo
      break
    }
  }
  return { cards, bestCards, evaluation: bestHand }
}

// ═══════════════════════════════════════════════
// NPC 对话系统
// ═══════════════════════════════════════════════

/**
 * 获取 NPC 对特定结果的对话
 * @param {Object} npc - NPC 配置对象
 * @param {number} result - 1(玩家赢) / 0(平局) / -1(NPC赢)
 * @param {boolean} isRematch - 是否重赛
 * @returns {string} 对话文本
 */
function getNpcDialogue(npc, result, isRematch) {
  let pool

  if (result > 0) {
    // 玩家赢了 → NPC 的 loseLines
    pool = isRematch && npc.rematchLoseLines ? npc.rematchLoseLines : npc.loseLines
  } else if (result < 0) {
    // NPC 赢了
    pool = isRematch && npc.rematchWinLines ? npc.rematchWinLines : npc.winLines
  } else {
    // 平局
    pool = isRematch && npc.rematchTieLines ? npc.rematchTieLines : npc.tieLines
  }

  return pool[Math.floor(Math.random() * pool.length)]
}

/**
 * 根据 NPC 的赌风计算调整后的下注
 * @param {Object} npc
 * @param {number} playerBet - 玩家的原始下注
 * @returns {number} NPC 有效下注（用于反映其风格）
 */
function getNpcEffectiveBet(npc, playerBet) {
  const style = npc.betStyle
  if (style === 'conservative') {
    // 保守型：真实实力比玩家投注低 10-30%
    return Math.floor(playerBet * (0.7 + Math.random() * 0.2))
  }
  if (style === 'aggressive') {
    // 激进型：看起来实力比实际投注高 10-30%（唬人）
    return Math.floor(playerBet * (1.1 + Math.random() * 0.3))
  }
  // normal: 持平
  return playerBet
}

/**
 * 创建一个随机的 NPC 遇到 （把 NPC memory 和 rematch 信息包装进去）
 * @param {string|null} runId - 当前游戏运行 ID
 * @returns {Object} { npc, isRematch, npcMemory }
 */
function pickNpc(runId) {
  const npc = POKER_NPCS[Math.floor(Math.random() * POKER_NPCS.length)]

  let isRematch = false
  let npcMemory = null

  if (runId) {
    const runMemory = npcMemoryStore.get(runId)
    if (runMemory && runMemory[npc.id]) {
      isRematch = true
      npcMemory = runMemory[npc.id]
    }
  }

  return { npc, isRematch, npcMemory }
}

/**
 * 记录 NPC 对局结果到内存
 * @param {string} runId
 * @param {Object} npc
 * @param {number} result
 */
function recordNpcEncounter(runId, npc, result) {
  if (!runId) return

  if (!npcMemoryStore.has(runId)) {
    npcMemoryStore.set(runId, {})
  }

  const runMemory = npcMemoryStore.get(runId)
  if (!runMemory[npc.id]) {
    runMemory[npc.id] = { encounterCount: 0, lastResult: null, wins: 0, losses: 0, ties: 0 }
  }

  const mem = runMemory[npc.id]
  mem.encounterCount++
  mem.lastResult = result
  if (result > 0) mem.losses++    // player wins → NPC loses
  else if (result < 0) mem.wins++ // NPC wins
  else mem.ties++
}

/**
 * 检查 NPC 是否掉落签名物品
 * @param {Object} npc
 * @param {number} result - 对局结果
 * @returns {Object|null} item 或 null
 */
function checkSignatureDrop(npc, result) {
  if (result <= 0) return null // 只有玩家赢了才有掉落
  if (!npc.signatureItem) return null
  if (Math.random() < npc.signatureItem.chance) {
    return {
      id: npc.signatureItem.id,
      icon: npc.signatureItem.icon,
      name: npc.signatureItem.name,
    }
  }
  return null
}

/**
 * 判断是否诈唬成功（用于提升体验的随机因素）
 * @param {Object} npc
 * @param {number} playerBet
 * @param {number} npcEffectiveBet
 * @returns {boolean} 是否诈唬成功（NPC随机获得优势）
 */
function isBluffSuccessful(npc, playerBet, npcEffectiveBet) {
  if (npc.betStyle === 'conservative') return false // 保守派不诈唬
  return Math.random() < npc.bluffChance
}

// ═══════════════════════════════════════════════
// 公开接口
// ═══════════════════════════════════════════════

/**
 * 完整的一局扑克
 * @param {number} playerBet - 玩家下注
 * @param {string|null} runId - 游戏运行ID（用于记忆/重赛对话）
 * @returns {Object} 对局结果
 */
function playRound(playerBet, runId = null) {
  const deck = shuffleDeck(createDeck())

  const player = dealAndEvaluate(deck)
  const npc = dealAndEvaluate(deck)

  // 选中对战的 NPC
  const { npc: npcProfile, isRematch } = pickNpc(runId)

  // 基础结果
  let result = compareHands(player.evaluation, npc.evaluation)

  // 诈唬机制：如果 NPC 诈唬成功，有一定几率逆转结果（仅当未分胜负时微调）
  const effectiveBet = getNpcEffectiveBet(npcProfile, playerBet)
  const bluffing = isBluffSuccessful(npcProfile, playerBet, effectiveBet)

  // 诈唬只影响接近的牌局：±1 级牌型差或同等牌型
  const handDiff = Math.abs(player.evaluation.rank - npc.evaluation.rank)
  if (bluffing && handDiff <= 1 && result !== 0) {
    // 诈唬让 NPC 在接近但有微弱劣势时翻转心理优势
    // 实际上不改变牌局结果，只是用于调整描述
    // 保留原始 result，但标记 bluffUsed
  }

  // 计算奖励
  let reward = 0
  if (result > 0) {
    const multipliers = {
      0: 1, 1: 1.5, 2: 2, 3: 3, 4: 4, 5: 5, 6: 8, 7: 12, 8: 20, 9: 50,
    }
    reward = Math.floor(playerBet * (multipliers[player.evaluation.rank] || 1))
  } else if (result < 0) {
    reward = -playerBet
  }

  // 签名物品掉落
  const droppedItem = checkSignatureDrop(npcProfile, result)

  // 对话
  const dialogue = getNpcDialogue(npcProfile, result, isRematch)

  // 记录这次相遇
  recordNpcEncounter(runId, npcProfile, result)

  return {
    player: {
      cards: player.bestCards,
      hand: player.evaluation,
      display: formatCards(player.bestCards),
      allCards: formatCards(player.cards),
    },
    npc: {
      cards: npc.bestCards,
      hand: npc.evaluation,
      display: formatCards(npc.bestCards),
      allCards: formatCards(npc.cards),
      name: npcProfile.name,
      icon: npcProfile.icon,
      personality: npcProfile.personality,
    },
    result, // 1=赢, -1=输, 0=平
    reward,
    dialogue,
    isRematch,
    bluffUsed: bluffing && handDiff <= 1 && result !== 0,
    droppedItem,
    npcId: npcProfile.id,
  }
}

/**
 * 获取 NPC 性格描述（用于首次遭遇展示）
 * @param {string} npcId
 * @returns {Object|null}
 */
function getNpcProfile(npcId) {
  const npc = POKER_NPCS.find(n => n.id === npcId)
  if (!npc) return null
  return {
    name: npc.name,
    icon: npc.icon,
    personality: npc.personality,
    description: npc.description,
  }
}

/**
 * 获取当前 run 的 NPC 交锋统计
 * @param {string} runId
 * @returns {Object}
 */
function getNpcEncounterStats(runId) {
  if (!runId || !npcMemoryStore.has(runId)) return {}
  return npcMemoryStore.get(runId)
}

/**
 * 清理指定 run 的 NPC 记忆（玩家苏醒时调用）
 * @param {string} runId
 */
function clearNpcMemory(runId) {
  npcMemoryStore.delete(runId)
}

module.exports = {
  createDeck,
  shuffleDeck,
  evaluateHand,
  compareHands,
  formatCards,
  playRound,
  getNpcProfile,
  getNpcEncounterStats,
  clearNpcMemory,
  HAND_RANKS,
  HAND_NAMES,
  POKER_NPCS,
}
