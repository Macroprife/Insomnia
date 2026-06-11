/**
 * AI 网关 - 调度所有 LLM 调用
 * 支持流式(SSE)和非流式两种模式
 * 支持多 Provider: Ollama / DeepSeek / OpenRouter
 */

const http = require('http')
const https = require('https')

// AI 配置 - 多 Provider 支持
const AI_CONFIG = {
  provider: process.env.AI_PROVIDER || 'ollama',
  // Ollama 配置（本地部署）
  ollama: {
    baseUrl: process.env.OLLAMA_HOST || 'localhost',
    port: process.env.OLLAMA_PORT || '11434',
    model: process.env.OLLAMA_MODEL || 'deepseek-r1:8b',
  },
  // DeepSeek 配置（远端 API）
  deepseek: {
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    baseUrl: 'api.deepseek.com',
    path: '/v1/chat/completions',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  },
  // OpenRouter 配置（远端 API, 聚合多模型）
  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || '',
    baseUrl: 'openrouter.ai',
    path: '/api/v1/chat/completions',
    model: process.env.OPENROUTER_MODEL || 'deepseek/deepseek-chat-v3-0324:free',
  },
  maxTokens: parseInt(process.env.AI_MAX_TOKENS) || 500,
}

// 各场景的 System Prompt 模板
const PROMPTS = {
  ENVIRONMENT_L1: `你是"深层梦呓"游戏的梦境编织者。玩家正在第一层梦境(浅表浅梦)自由探索。
背景:这些梦不属于任何人,是人类集体潜意识的碎片,不断生长、变化、消亡。
氛围:扭曲的现代都市、霓虹灯、记忆碎片、无意识人群、无目的的流浪者。
要求:用2-3句话描述当前房间/场景,要有画面感,要有梦境的荒诞感。玩家没有任务,只是在漫游。
禁止:不要提到游戏机制、不要说"你可以选择"、不要跳出梦境叙事、不要暗示任务目标。
风格:介于爱丽丝梦游仙境和盗梦空间之间,略带诗意的迷惘。`,

  ENVIRONMENT_L2: `你是"深层梦呓"游戏的梦境编织者。玩家正在第二层梦境(集体意识)自由探索。
背景:这里是人类千百年沉淀的潜意识海洋,神话与原型在此游荡。
氛围:宏大史诗奇幻、神话场景、颠倒的童话、永恒的黄昏、巨龙迷宫。
要求:用2-3句话描述场景,充满人类集体潜意识的符号。玩家是漫游者,不是拯救者。
风格:荣格式的神话叙事,庄严但诡异。`,

  ENVIRONMENT_L3: `你是"深层梦呓"游戏的梦境编织者。玩家正在第三层梦境(黑质深渊)自由探索。
背景:这里是梦的尽头,无人到达过,也没有人知道这里有什么。一切规则都在瓦解。
氛围:抽象几何空间、破碎镜面、纯黑与纯白、心跳声、时间的碎片。
要求:用2-3句话描述场景,极度抽象,像意识流文学。玩家不是来拯救什么,只是走到了这里。
风格:贝克特式的存在主义荒诞。`,

  ENCOUNTER: `你是"深层梦呓"游戏的NPC。梦境中的NPC没有完美逻辑,可能是记忆碎片或荒诞符号。
要求:用第一人称和玩家说话,1-2句话,要有个性但不讲常理。
禁止:不要解释自己是NPC,不要跳出梦境叙事。`,

  COMBAT: `你是"深层梦呓"游戏的梦魇判官。玩家正在对抗梦魇。
输入格式:玩家动作 | 判定结果(SUCCESS/FAIL)| 差值
要求:用梦境语言描述战斗结果,1-2句话。成功要帅气,失败要惊悚。
禁止:不要提到骰子、数值、游戏术语。`,

  SANITY_CHECK: `你是"深层梦呓"游戏的叙事守卫。玩家的输入试图破坏梦境逻辑。
要求:用梦境世界观反驳玩家,告诉他这个梦不接受他的狂妄。描述梦境的排斥反应。
语气:警告性质,不要惩罚感太重,但要让玩家知道边界。
输出:1-2句话的梦境排斥描述。`,

  AWAKENING: `你是"深层梦呓"游戏的旁白。玩家刚刚从梦中惊醒。
背景:玩家是自由探索梦境的入梦者,没有任务,只是漫游到了力竭。
要求:用2句话描述惊醒的过程和回到现实的感觉,可以是解脱、失落、或意犹未尽,随机选择一种情绪。
风格:从梦幻回到现实的落差,但不要悲情,更像是午睡醒来时的恍惚。`,
}

function selectPrompt(action, layer) {
  switch (action) {
    case 'ENVIRONMENT':
      return PROMPTS[`ENVIRONMENT_L${Math.min(layer, 3)}`]
    case 'ENCOUNTER':
      return PROMPTS.ENCOUNTER
    case 'COMBAT':
      return PROMPTS.COMBAT
    case 'SANITY_CHECK':
      return PROMPTS.SANITY_CHECK
    case 'AWAKENING':
      return PROMPTS.AWAKENING
    default:
      return PROMPTS.ENVIRONMENT_L1
  }
}

function buildUserMessage(action, context) {
  const { run, playerInput } = context
  
  // 构建历史上下文（最近5条）
  let historyContext = ''
  if (run?.history && run.history.length > 0) {
    const recentHistory = run.history.slice(-5)
    historyContext = '\n\n【最近梦境片段】\n' + recentHistory.map(h => h.text).join('\n---\n')
  }
  
  switch (action) {
    case 'ENVIRONMENT': {
      // 注入随机细节
      // 强迫症天赋：多1-2个细节
      const detailCount = run?.trait?.detailBonus ? 3 : 2
      const details = contentPool.injectDetails(detailCount)
      return `玩家刚进入第${run.layer}层梦境的第${run.room + 1}个房间。已探索${run.roomCount}个房间。
场景中可以包含以下细节:${details.join('；')}。
请生成房间描述,自然地融入${detailCount - 1}-${detailCount}个细节。${historyContext}`
    }
    case 'ENCOUNTER': {
      const npc = contentPool.generateNpcDescription(null, run?.npcsEncountered)
      return `场景:${context.scene || '未知'}。NPC信息:${npc.description}。请用这个NPC的第一人称和玩家说话,1-2句话。${historyContext}`
    }
    case 'COMBAT':
      return `玩家动作:${playerInput} | 判定结果:${context.result?.success ? 'SUCCESS' : 'FAIL'} | 差值:${context.result?.margin || 0}${historyContext}`
    case 'SANITY_CHECK':
      return `玩家输入:${playerInput}。请用梦境世界观回应。${historyContext}`
    case 'AWAKENING':
      return `玩家在第${run.layer}层梦境惊醒,探索了${run.roomCount}个房间,获得${run.cognition}认知碎片。请描述惊醒过程。${historyContext}`
    default:
      return historyContext || ''
  }
}

/**
 * 获取当前 provider 的连接配置
 * 返回: { protocol, hostname, port, path, model, headers }
 */
function getConnection() {
  const provider = AI_CONFIG.provider

  switch (provider) {
    case 'ollama':
      return {
        protocol: 'http',
        hostname: AI_CONFIG.ollama.baseUrl,
        port: AI_CONFIG.ollama.port,
        path: '/v1/chat/completions',
        model: AI_CONFIG.ollama.model,
        headers: { 'Content-Type': 'application/json' },
      }
    case 'deepseek':
      return {
        protocol: 'https',
        hostname: AI_CONFIG.deepseek.baseUrl,
        port: 443,
        path: AI_CONFIG.deepseek.path,
        model: AI_CONFIG.deepseek.model,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AI_CONFIG.deepseek.apiKey}`,
        },
      }
    case 'openrouter':
      return {
        protocol: 'https',
        hostname: AI_CONFIG.openrouter.baseUrl,
        port: 443,
        path: AI_CONFIG.openrouter.path,
        model: AI_CONFIG.openrouter.model,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AI_CONFIG.openrouter.apiKey}`,
        },
      }
    default:
      throw new Error(`未知的 AI provider: ${provider}，支持: ollama, deepseek, openrouter`)
  }
}

/**
 * 统一 AI 调用入口
 * @param {Array} messages - [{role, content}, ...]
 * @param {boolean} [stream=false] - 是否流式
 * @returns {Promise<string>|Promise<AsyncGenerator>} - stream=false 返回文本, stream=true 返回 async generator
 */
async function callAI(messages, stream = false) {
  const conn = getConnection()

  const payload = JSON.stringify({
    model: conn.model,
    messages,
    max_tokens: AI_CONFIG.maxTokens,
    temperature: 0.85,
    ...(stream ? { stream: true } : {}),
  })

  if (stream) {
    return streamRequest(conn, payload)
  }
  return nonStreamRequest(conn, payload)
}

/**
 * 流式调用 - 返回 async generator, 每次 yield 一个 token
 * 保持原有函数签名
 */
async function* generateStream(action, context) {
  const { run } = context
  const systemPrompt = selectPrompt(action, run?.layer || 1)
  const userMessage = buildUserMessage(action, context)

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage },
  ]

  const generator = await callAI(messages, true)
  yield* generator
}

/**
 * 底层 SSE 流解析 - 真正的流式 async generator
 * 用 promise 队列桥接 HTTP 事件流和 async generator
 * 支持 Ollama (http) 和 DeepSeek/OpenRouter (https)
 */
async function* streamRequest(conn, payload) {
  const httpModule = conn.protocol === 'https' ? https : http

  // promise 队列：生产者 push resolve, 消费者 await
  const queue = []
  let done = false

  const options = {
    hostname: conn.hostname,
    port: conn.port,
    path: conn.path,
    method: 'POST',
    headers: conn.headers,
  }

  const req = httpModule.request(options, (res) => {
    res.setEncoding('utf8')
    let buffer = ''

    res.on('data', (chunk) => {
      buffer += chunk

      // SSE 规范：以双换行 \n\n 分隔每一帧
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)

        const lines = frame.split('\n')
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue
          const data = trimmed.slice(6)
          if (data === '[DONE]') continue
          try {
            const json = JSON.parse(data)
            const content = json.choices?.[0]?.delta?.content
            if (content) {
              // 有数据就 resolve 排队的消费者
              const resolve = queue.shift()
              if (resolve) resolve({ value: content, done: false })
              else queue.push(content)
            }
          } catch (e) {}
        }

        boundary = buffer.indexOf('\n\n')
      }
    })

    res.on('end', () => {
      done = true
      // 唤醒所有还在等的消费者
      while (queue.length > 0) {
        const resolve = queue.shift()
        if (typeof resolve === 'function') resolve({ value: undefined, done: true })
      }
    })
  })

  req.on('error', () => {
    done = true
    while (queue.length > 0) {
      const resolve = queue.shift()
      if (typeof resolve === 'function') resolve({ value: undefined, done: true })
    }
  })

  req.write(payload)
  req.end()

  // 消费循环：每 yield 一次就等下一个 token
  while (true) {
    const item = await new Promise((resolve) => {
      // 先检查队列里有没有现成数据
      if (queue.length > 0) {
        const val = queue.shift()
        if (typeof val === 'string') {
          resolve({ value: val, done: false })
          return
        }
        // val 是 resolve 函数（不应该走到这）
      }
      if (done) {
        resolve({ value: undefined, done: true })
        return
      }
      // 没有数据就排队等
      queue.push(resolve)
    })

    if (item.done) return
    yield item.value
  }
}

/**
 * 非流式请求 - 兼容所有 provider
 */
async function nonStreamRequest(conn, payload) {
  return new Promise((resolve) => {
    const httpModule = conn.protocol === 'https' ? https : http

    const options = {
      hostname: conn.hostname,
      port: conn.port,
      path: conn.path,
      method: 'POST',
      headers: conn.headers,
    }

    const req = httpModule.request(options, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try {
          const json = JSON.parse(data)
          resolve(json.choices?.[0]?.message?.content || '【梦境模糊了...】')
        } catch (e) {
          resolve('【梦境模糊了...】')
        }
      })
    })

    req.on('error', () => resolve('【梦境模糊了...】'))
    req.write(payload)
    req.end()
  })
}

/**
 * 非流式调用 - 兼容旧逻辑
 */
async function callLLM(systemPrompt, userMessage) {
  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage },
  ]
  return callAI(messages, false)
}

/**
 * 非流式生成
 */
async function generate(action, context) {
  const { run } = context
  const systemPrompt = selectPrompt(action, run?.layer || 1)
  const userMessage = buildUserMessage(action, context)
  return callLLM(systemPrompt, userMessage)
}

/**
 * 获取当前 provider 的配置信息（诊断用）
 * @returns {{ provider: string, model: string, endpoint: string, maxTokens: number }}
 */
function getConfig() {
  const provider = AI_CONFIG.provider
  const conn = getConnection()
  const portStr = conn.port && conn.port !== 443 && conn.port !== 80 ? `:${conn.port}` : ''
  return {
    provider,
    model: conn.model,
    endpoint: `${conn.protocol}://${conn.hostname}${portStr}${conn.path}`,
    maxTokens: AI_CONFIG.maxTokens,
  }
}

module.exports = {
  generate,
  generateStream,
  PROMPTS,
  AI_CONFIG,
  getConfig,
}
