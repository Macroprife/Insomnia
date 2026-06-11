/**
 * 命运分支系统
 * 机遇点 + 道路选择，影响后续剧情走向
 * 技能树系统：每条道路3层天赋，每层2选1
 */

// 四条主要道路
const PATHS = {
  WEALTH: {
    id: 'WEALTH',
    name: '黄金之路',
    icon: '💰',
    desc: '掌握财富，用金钱撬动梦境',
    keywords: ['金币', '珠宝', '交易', '商人', '财富', '奢华', '贪婪'],
    combatStyle: '雇佣/收买',
    bonusStat: 'cognition',
  },
  POWER: {
    id: 'POWER',
    name: '权柄之路',
    icon: '👑',
    desc: '掌握权力，让梦境的居民臣服',
    keywords: ['王座', '命令', '臣服', '统治', '军团', '帝国', '秩序'],
    combatStyle: '指挥/威慑',
    bonusStat: 'lucidity',
  },
  ARCANE: {
    id: 'ARCANE',
    name: '异能之路',
    icon: '🔮',
    desc: '掌握超自然力量，扭曲梦境规则',
    keywords: ['魔法', '符文', '咒语', '变形', '预知', '念力', '幻术'],
    combatStyle: '超能力释放',
    bonusStat: 'imagination',
  },
  TRUTH: {
    id: 'TRUTH',
    name: '真相之路',
    icon: '👁️',
    desc: '追寻梦境的本质，直面深层秘密',
    keywords: ['记忆', '真相', '觉醒', '洞察', '秘密', '本源', '虚实'],
    combatStyle: '看破弱点',
    bonusStat: 'imagination',
  },
}

// ============================================
//  技能树定义
// ============================================

/**
 * 每条道路3层天赋，每层2个技能互斥（只能选一个）。
 * effect 函数接收 run 对象，返回要合并到 run._pathModifiers 的修饰器对象。
 */
const SKILL_TREES = {
  // ---------- 黄金之路 ----------
  WEALTH: {
    pathId: 'WEALTH',
    tiers: [
      {
        tier: 1,
        skills: [
          {
            id: 'wealth_bargain',
            name: '讨价还价',
            icon: '🤝',
            desc: '物品掉落出售时额外获得 +20 认知',
            effect: (run) => ({ bargainBonus: 20 }),
          },
          {
            id: 'wealth_generous',
            name: '慷慨馈赠',
            icon: '🎁',
            desc: 'NPC 赠送物品的概率大幅提升',
            effect: (run) => ({ generousGift: true }),
          },
        ],
      },
      {
        tier: 2,
        skills: [
          {
            id: 'wealth_gold_armor',
            name: '黄金铠甲',
            icon: '🛡️',
            desc: '战斗中受到的伤害减少 20%',
            effect: (run) => ({ damageReduction: 0.2 }),
          },
          {
            id: 'wealth_midas',
            name: '点金术',
            icon: '✨',
            desc: '认知获取量 +25%',
            effect: (run) => ({ cognitionGainMultiplier: 0.25 }),
          },
        ],
      },
      {
        tier: 3,
        skills: [
          {
            id: 'wealth_domain',
            name: '财富领域',
            icon: '🏛️',
            desc: '可在梦境中花费 50 认知购买物品',
            effect: (run) => ({ canBuyItemsMidRun: true, midRunShopCost: 50 }),
          },
          {
            id: 'wealth_hegemony',
            name: '经济霸权',
            icon: '🌍',
            desc: '所有物品效果翻倍',
            effect: (run) => ({ doubleItemEffects: true }),
          },
        ],
      },
    ],
  },

  // ---------- 权柄之路 ----------
  POWER: {
    pathId: 'POWER',
    tiers: [
      {
        tier: 1,
        skills: [
          {
            id: 'power_iron_fist',
            name: '铁腕',
            icon: '✊',
            desc: '战斗伤害 +30%',
            effect: (run) => ({ combatDamageBonus: 0.3 }),
          },
          {
            id: 'power_diplomacy',
            name: '外交豁免',
            icon: '🤝',
            desc: '可以跳过任意一次遭遇战',
            effect: (run) => ({ canSkipEncounter: true }),
          },
        ],
      },
      {
        tier: 2,
        skills: [
          {
            id: 'power_legion',
            name: '军团召唤',
            icon: '⚔️',
            desc: '战斗中召唤 NPC 盟友，使敌人生命值 -30%',
            effect: (run) => ({ enemyHpReduction: 0.3 }),
          },
          {
            id: 'power_divine_right',
            name: '王权神授',
            icon: '👑',
            desc: '最大清醒值 +30',
            effect: (run) => ({ lucidityBonus: 30 }),
          },
        ],
      },
      {
        tier: 3,
        skills: [
          {
            id: 'power_absolute_cmd',
            name: '绝对命令',
            icon: '📜',
            desc: '可以直接命令敌人逃离战斗',
            effect: (run) => ({ canOrderFlee: true }),
          },
          {
            id: 'power_imperial_domain',
            name: '帝国领域',
            icon: '🏰',
            desc: '所有遭遇都能获得认知',
            effect: (run) => ({ allEncountersGiveCognition: true }),
          },
        ],
      },
    ],
  },

  // ---------- 异能之路 ----------
  ARCANE: {
    pathId: 'ARCANE',
    tiers: [
      {
        tier: 1,
        skills: [
          {
            id: 'arcane_rune',
            name: '符文亲和',
            icon: '🔣',
            desc: '想象力消耗减少 30%',
            effect: (run) => ({ imaginationCostReduction: 0.3 }),
          },
          {
            id: 'arcane_precog',
            name: '预知闪避',
            icon: '👀',
            desc: '25% 概率闪避攻击',
            effect: (run) => ({ dodgeChance: 0.25 }),
          },
        ],
      },
      {
        tier: 2,
        skills: [
          {
            id: 'arcane_shapeshift',
            name: '变形术',
            icon: '🔄',
            desc: '可以变形以躲避危险',
            effect: (run) => ({ canShapeshift: true }),
          },
          {
            id: 'arcane_telekinetic',
            name: '念力冲击',
            icon: '💥',
            desc: '想象力可以转化为战斗伤害',
            effect: (run) => ({ imaginationAsDamage: true }),
          },
        ],
      },
      {
        tier: 3,
        skills: [
          {
            id: 'arcane_rule_warp',
            name: '法则扭曲',
            icon: '🌀',
            desc: '每次梦境可打破一条规则',
            effect: (run) => ({ canBreakRule: true, ruleBreakCount: 1 }),
          },
          {
            id: 'arcane_domain',
            name: '异能领域',
            icon: '🌌',
            desc: '想象力在每个房间自动回复',
            effect: (run) => ({ imaginationRegenPerRoom: true }),
          },
        ],
      },
    ],
  },

  // ---------- 真相之路 ----------
  TRUTH: {
    pathId: 'TRUTH',
    tiers: [
      {
        tier: 1,
        skills: [
          {
            id: 'truth_insight',
            name: '洞察弱点',
            icon: '🔍',
            desc: '战斗前可查看敌人属性',
            effect: (run) => ({ seeEnemyStats: true }),
          },
          {
            id: 'truth_recall',
            name: '记忆回溯',
            icon: '⏪',
            desc: '每场梦境可重做一次上一次动作',
            effect: (run) => ({ canRedoAction: true, redoCount: 1 }),
          },
        ],
      },
      {
        tier: 2,
        skills: [
          {
            id: 'truth_xray',
            name: '虚实透视',
            icon: '🕶️',
            desc: '房间描述揭示隐藏物品',
            effect: (run) => ({ revealHiddenItems: true }),
          },
          {
            id: 'truth_eye',
            name: '真相之眼',
            icon: '👁️',
            desc: 'NPC 永远说真话，获得更好奖励',
            effect: (run) => ({ npcAlwaysTruthful: true, npcBetterRewards: true }),
          },
        ],
      },
      {
        tier: 3,
        skills: [
          {
            id: 'truth_deconstruct',
            name: '梦境解构',
            icon: '🧩',
            desc: '分析并削弱敌人，使其生命 -50%',
            effect: (run) => ({ deconstructEnemyHpReduction: 0.5 }),
          },
          {
            id: 'truth_domain',
            name: '真相领域',
            icon: '✨',
            desc: '所有房间直接揭示隐藏秘密',
            effect: (run) => ({ revealAllRoomSecrets: true }),
          },
        ],
      },
    ],
  },
}

// 机遇点模板 - 随机触发
const DESTINY_MOMENTS = [
  {
    id: 'merchant',
    title: '神秘商人',
    description: '一个戴着面具的身影从阴影中走出，手中托着四件物品，每一件都在发光。',
    choices: [
      { path: 'WEALTH', text: '选择那袋永远装不满的金币', narrative: '金币的光芒映入你的眼瞳，你感到世界的规则在你眼中变成了数字。' },
      { path: 'POWER', text: '选择那顶锈迹斑斑的王冠', narrative: '王冠戴上头顶的瞬间，你听到无数低语声在向你宣誓效忠。' },
      { path: 'ARCANE', text: '选择那本没有文字的书', narrative: '书页上的空白开始流动，符文自行浮现在你的皮肤上。' },
      { path: 'TRUTH', text: '选择那面只能照见真相的镜子', narrative: '镜中没有你的倒影，只有一条向下延伸的无尽阶梯。' },
    ],
  },
  {
    id: 'crossroad',
    title: '梦境岔路',
    description: '四条道路在你面前分叉，每条路尽头的天空颜色都不同。路标上写着模糊的文字。',
    choices: [
      { path: 'WEALTH', text: '走向金色天空的方向', narrative: '脚下的路变成了黄金砖，每一步都发出清脆的声响。空气中弥漫着财富的味道。' },
      { path: 'POWER', text: '走向血红色天空的方向', narrative: '道路两旁出现了跪拜的人影，他们低着头为你让路。' },
      { path: 'ARCANE', text: '走向紫色极光的方向', narrative: '你的脚步变得轻盈，身体开始悬浮。周围的空气在你指尖凝结成可见的丝线。' },
      { path: 'TRUTH', text: '走向纯白虚无的方向', narrative: '一切颜色褪去，你感到自己正在被"看透"。梦境的底层代码在你眼前闪烁。' },
    ],
  },
  {
    id: 'whisper',
    title: '深渊低语',
    description: '黑暗中传来一个声音，它同时在你耳边和脑海中响起："选一条路，我会给你力量。"',
    choices: [
      { path: 'WEALTH', text: '"我想要无尽的资源"', narrative: '你的口袋里开始涌出金币，每一枚都刻着你的名字。梦境开始围绕你运转。' },
      { path: 'POWER', text: '"我想要所有人听从我"', narrative: '声音笑了。周围的梦境生物突然停下动作，齐刷刷地转向你，等待命令。' },
      { path: 'ARCANE', text: '"我想要超越规则"', narrative: '你的双手开始发光，你能感受到梦境的"代码"在你指尖流淌。' },
      { path: 'TRUTH', text: '"我想要知道这一切的真相"', narrative: '沉默片刻后，声音说："你会知道的。但真相未必是你想要的。"' },
    ],
  },
  {
    id: 'fallen',
    title: '坠落之物',
    description: '天空中有什么东西掉了下来，重重地砸在你面前。尘埃散去后，露出四样东西。',
    choices: [
      { path: 'WEALTH', text: '一个装满宝石的保险箱', narrative: '保险箱自动打开，宝石的光芒照亮了整条街。你感到周围的世界开始用金钱衡量一切。' },
      { path: 'POWER', text: '一把插在石中的剑', narrative: '你握住剑柄，轻松拔出。梦境中传来号角声，仿佛在宣告新王降临。' },
      { path: 'ARCANE', text: '一颗仍在跳动的紫色心脏', narrative: '心脏融入你的胸膛，你感到一股从未有过的力量在血管中奔涌。' },
      { path: 'TRUTH', text: '一块刻满公式的石板', narrative: '石板上的公式开始自行解读，你看到了梦境的底层架构——一切都是信息。' },
    ],
  },
]

// 路径加成：根据选择的道路获得被动效果
function getPathBonus(pathId) {
  const bonuses = {
    WEALTH: {
      cognitionMultiplier: 2.0,    // 认知碎片获取翻倍
      shopDiscount: 0.5,           // 商店半价
      specialEvent: 'encounter_merchant', // 更容易遇到商人
    },
    POWER: {
      lucidityBonus: 30,           // 清醒值上限+30
      intimidation: true,          // 可以威慑敌人跳过战斗
      specialEvent: 'command_npc',  // 可以命令NPC
    },
    ARCANE: {
      imaginationBonus: 20,        // 想象力上限+20
      freeAbility: true,           // 每3次探索免费使用一次超能力
      specialEvent: 'bend_reality', // 可以扭曲场景
    },
    TRUTH: {
      revealWeakness: true,        // 战斗中显示敌人弱点
      memorySight: true,           // 可以看到NPC的记忆
      specialEvent: 'see_code',    // 可以看到梦境的底层逻辑
    },
  }
  return bonuses[pathId] || {}
}

// ============================================
//  技能树操作函数
// ============================================

/**
 * 获取指定路径的技能树定义
 * @param {string} pathId - 路径ID
 * @returns {object|null} 技能树或null
 */
function getPathSkills(pathId) {
  const tree = SKILL_TREES[pathId]
  if (!tree) return null
  // 深拷贝防止外部修改
  return JSON.parse(JSON.stringify(tree))
}

/**
 * 获取玩家当前已选择的技能列表（含详细信息）
 * @param {object} run - 当前游戏状态
 * @returns {Array} 已选技能详情数组
 */
function getChosenSkills(run) {
  const chosen = run.pathSkills || []
  return chosen.map(s => {
    const tree = SKILL_TREES[s.pathId]
    if (!tree) return s
    for (const tier of tree.tiers) {
      for (const skill of tier.skills) {
        if (skill.id === s.skillId) {
          return {
            ...s,
            name: skill.name,
            icon: skill.icon,
            desc: skill.desc,
            tier: skill.tier,
          }
        }
      }
    }
    return s
  })
}

/**
 * 玩家选择一条路径下的某个技能
 * @param {object} run - 当前游戏状态
 * @param {string} pathId - 路径ID
 * @param {number} tier - 层数 (1-3)
 * @param {number} skillIndex - 技能索引 (0 或 1)
 * @returns {{ success: boolean, error?: string, run: object }}
 */
function chooseSkill(run, pathId, tier, skillIndex) {
  const tree = SKILL_TREES[pathId]
  if (!tree) return { success: false, error: `未知路径: ${pathId}`, run }

  const tierDef = tree.tiers[tier - 1]
  if (!tierDef) return { success: false, error: `层数 ${tier} 无效`, run }

  const skill = tierDef.skills[skillIndex]
  if (!skill) return { success: false, error: `技能索引 ${skillIndex} 无效`, run }

  // 初始化技能列表
  if (!run.pathSkills) run.pathSkills = []

  // 检查该层是否已选过技能（每层只能选一个）
  const alreadyHasTier = run.pathSkills.some(s => s.pathId === pathId && s.tier === tier)
  if (alreadyHasTier) {
    return { success: false, error: `路径"${pathId}"的第${tier}层已选择过技能`, run }
  }

  // 记录技能选择
  run.pathSkills.push({
    pathId,
    tier,
    skillId: skill.id,
    chosenAt: run.room || 0,
  })

  // 应用技能修饰器
  run = applyPathSkills(run)

  return { success: true, run }
}

/**
 * 重新应用所有已选技能的修饰器到 run 对象
 * 每次选择新技能或初始化时调用
 * @param {object} run - 当前游戏状态
 * @returns {object} 更新后的 run
 */
function applyPathSkills(run) {
  // 重置修饰器
  run._pathModifiers = {}

  const chosen = run.pathSkills || []
  for (const entry of chosen) {
    const tree = SKILL_TREES[entry.pathId]
    if (!tree) continue
    for (const tierDef of tree.tiers) {
      for (const skill of tierDef.skills) {
        if (skill.id === entry.skillId) {
          const mods = skill.effect(run)
          Object.assign(run._pathModifiers, mods)
        }
      }
    }
  }

  return run
}

// ============================================
//  整合到现有路径选择逻辑
// ============================================

// 随机获取一个机遇点
function getRandomDestinyMoment() {
  const index = Math.floor(Math.random() * DESTINY_MOMENTS.length)
  return { ...DESTINY_MOMENTS[index] }
}

// 检查是否应该触发机遇点（每8-15个房间触发一次，概率较低）
function shouldTriggerDestiny(roomCount, lastDestinyRoom) {
  if (roomCount < 6) return false
  const gap = roomCount - (lastDestinyRoom || 0)
  if (gap < 8) return false
  if (gap >= 15) return true
  return Math.random() < 0.25
}

// 应用路径选择到游戏状态（已扩展：选择路径后自动提供技能选择）
function applyPathChoice(run, choice) {
  const path = PATHS[choice.path]
  if (!path) return run

  // 记录选择
  if (!run.paths) run.paths = []
  run.paths.push({
    pathId: choice.path,
    room: run.room,
    timestamp: Date.now(),
  })

  // 记录主路径（第一次选择为主）
  if (!run.primaryPath) {
    run.primaryPath = choice.path
  }

  // 路径冲突检测：选了非主路径时有惩罚
  let conflict = false
  let conflictDesc = ''
  if (run.primaryPath && run.primaryPath !== choice.path) {
    conflict = true
    // 主路径加成减半
    if (run.cognitionMultiplier > 1) run.cognitionMultiplier *= 0.75
    // 撕裂描述
    const pathA = PATHS[run.primaryPath]
    const pathB = path
    conflictDesc = `你的${pathA.name}与${pathB.name}产生了撕裂。你感到主路径的力量在减弱。`
  }

  // 路径融合检测：同路径选3次触发融合
  const samePathCount = run.paths.filter(p => p.pathId === choice.path).length
  let fusion = false
  let fusionDesc = ''
  if (samePathCount >= 3) {
    fusion = true
    // 融合加成
    const bonus = getPathBonus(choice.path)
    if (bonus.cognitionMultiplier) run.cognitionMultiplier = (run.cognitionMultiplier || 1) * 1.5
    if (bonus.lucidityBonus) { run.maxLucidity += 20; run.lucidity = Math.min(run.lucidity + 20, run.maxLucidity) }
    if (bonus.imaginationBonus) { run.maxImagination += 15; run.imagination = Math.min(run.imagination + 15, run.maxImagination) }
    fusionDesc = `你完全融入了${path.name}。道路的力量在你体内共鸣，获得了额外的加成。`
  }

  // 应用路径加成
  const bonus = getPathBonus(choice.path)
  if (bonus.cognitionMultiplier && !conflict) {
    run.cognitionMultiplier = (run.cognitionMultiplier || 1) * bonus.cognitionMultiplier
  }
  if (bonus.lucidityBonus) {
    run.maxLucidity += bonus.lucidityBonus
    run.lucidity = Math.min(run.lucidity + bonus.lucidityBonus, run.maxLucidity)
  }
  if (bonus.imaginationBonus) {
    run.maxImagination += bonus.imaginationBonus
    run.imagination = Math.min(run.imagination + bonus.imaginationBonus, run.maxImagination)
  }
  if (bonus.revealWeakness) run.revealWeakness = true
  if (bonus.memorySight) run.memorySight = true
  if (bonus.intimidation) run.canIntimidate = true
  if (bonus.freeAbility) run.freeAbilityCount = 0

  run.lastDestinyRoom = run.room

  // 附加描述
  if (conflict) choice.narrative += `\n\n${conflictDesc}`
  if (fusion) choice.narrative += `\n\n${fusionDesc}`

  return run
}

/**
 * 在玩家选择路径后，触发技能选择
 * 返回可用的第一层技能供玩家挑选
 * @param {object} run - 当前游戏状态
 * @param {string} pathId - 刚选择的路径ID
 * @returns {{ availableTier: number|null, skills: Array, narrative: string }}
 */
function getInitialSkillsForPath(run, pathId) {
  const tree = SKILL_TREES[pathId]
  if (!tree) return { availableTier: null, skills: [], narrative: '' }

  // 找到玩家还未在该路径选择的最高优先层（从第1层开始）
  const chosenTiers = (run.pathSkills || [])
    .filter(s => s.pathId === pathId)
    .map(s => s.tier)

  for (const tierDef of tree.tiers) {
    if (!chosenTiers.includes(tierDef.tier)) {
      return {
        availableTier: tierDef.tier,
        skills: tierDef.skills,
        narrative: `你感到${PATHS[pathId].name}的力量在你体内流动，你可以领悟一项${tierDef.tier}层能力……`,
      }
    }
  }

  return { availableTier: null, skills: [], narrative: '你已经掌握了该路径的所有技能。' }
}

// 生成结局描述（根据主路径）
function generateEnding(run) {
  const endings = {
    WEALTH: [
      '你从梦中醒来，口袋里空空如也，但你的银行账户在现实中莫名多了几个零。',
      '你睁开眼，发现枕边散落着几枚不属于这个世界的金币。它们在阳光下缓缓蒸发。',
      '醒来后你发现自己对金钱的渴望淡了许多——在梦里你已经拥有过一切。',
    ],
    POWER: [
      '你醒来时仍保持着号令的姿势。窗外的世界似乎比昨天更安静了一些。',
      '梦中的臣民消失了，但你醒来后发现自己说话的语气变得不容置疑。',
      '你睁开眼，感到一种从未有过的笃定。梦里的王冠不在了，但权杖的触感仍留在掌心。',
    ],
    ARCANE: [
      '你醒来时指尖还在微微发光，几秒后才消散。你知道自己离梦境的规则更近了一步。',
      '梦中的符文消失了，但你闭上眼仍能看到它们的残影。下一次入梦会更容易。',
      '你睁开眼，房间里所有的电子设备同时闪烁了一下。你假装没注意到。',
    ],
    TRUTH: [
      '你醒来时脑海中残留着一串数字，像是某种坐标。你把它记了下来。',
      '梦的真相在醒来的一刻迅速褪去，只剩下一种感觉：一切都是信息。',
      '你睁开眼，盯着天花板看了很久。有什么东西变了，但你说不上来是什么。',
    ],
  }

  const path = run.primaryPath
  const pool = endings[path] || [
    '你从梦中醒来，一切如常。但你总觉得有什么东西不一样了。',
  ]
  return pool[Math.floor(Math.random() * pool.length)]
}

module.exports = {
  PATHS,
  DESTINY_MOMENTS,
  SKILL_TREES,
  getPathBonus,
  getRandomDestinyMoment,
  shouldTriggerDestiny,
  applyPathChoice,
  generateEnding,
  // 新导出：技能树函数
  getPathSkills,
  getChosenSkills,
  chooseSkill,
  applyPathSkills,
  getInitialSkillsForPath,
}
