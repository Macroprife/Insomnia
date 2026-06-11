/**
 * SSE 流式探索处理器
 * 处理 /api/game/:runId/stream 端点
 */

const gameEngine = require('../services/gameEngine')
const stateMachine = require('../services/stateMachine')
const aiGateway = require('../services/aiGateway')
const { GAME_STATES } = stateMachine

/**
 * 写 SSE 帧到 response
 */
function writeSSE(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`)
}

function writeDone(res) {
  writeSSE(res, { type: 'state', data: { eventType: 'DONE' } })
  res.write('data: [DONE]\n\n')
  res.end()
}

/**
 * 流式探索入口
 */
async function handleStream(req, res) {
  const { action, input, bet } = req.body
  const runId = req.params.runId
  const run = gameEngine.getGame(runId)
  if (!run) {
    res.status(404).json({ error: '游戏不存在' })
    return
  }

  // SSE 头
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  // 处理客户端断开
  let aborted = false
  req.on('close', () => { aborted = true })

  try {
    if (action === 'explore') {
      await handleExploreStream(run, res, req)
    } else if (action === 'input') {
      await handleInputStream(run, res, input)
    } else {
      writeSSE(res, { type: 'error', data: { error: '未知 action' } })
      writeDone(res)
    }
  } catch (e) {
    if (!aborted) {
      writeSSE(res, { type: 'error', data: { error: e.message } })
      writeDone(res)
    }
  }
}

/**
 * 探索流式处理
 */
async function handleExploreStream(run, res, req) {
  const gameResult = gameEngine.exploreNextState(run.runId)
  if (!gameResult) {
    writeDone(res)
    return
  }

  // 特殊事件（POKER/DESTINY/LAYER_TRANSITION/COMBAT）直接返回固定文本
  if (['POKER', 'DESTINY', 'LAYER_TRANSITION', 'COMBAT'].includes(gameResult.eventType)) {
    await handleSpecialEvent(run, gameResult, res)
    return
  }

  // 普通事件 → AI 流式生成
  const aiAction = gameResult.eventType === 'ENCOUNTER' ? 'ENCOUNTER' : 'ENVIRONMENT'
  await streamAIResponse(run, gameResult, aiAction, res)
}

/**
 * 特殊事件处理（固定文本，不需要 AI 生成）
 */
async function handleSpecialEvent(run, gameResult, res) {
  if (gameResult.eventType === 'LAYER_TRANSITION') {
    stateMachine.addHistory(run, gameResult.description)
    writeSSE(res, {
      type: 'state',
      data: toStatePayload(gameResult),
    })
    writeSSE(res, { type: 'done', data: { fullText: gameResult.description } })
    writeDone(res)
    return
  }

  if (gameResult.eventType === 'COMBAT' && gameResult.description) {
    stateMachine.addHistory(run, gameResult.description)
    writeSSE(res, {
      type: 'state',
      data: toStatePayload(gameResult),
    })
    writeSSE(res, { type: 'done', data: { fullText: gameResult.description } })
    writeDone(res)
    return
  }

  // POKER/DESTINY
  writeSSE(res, { type: 'result', data: gameResult })
  writeDone(res)
}

/**
 * AI 流式生成 + 发送状态帧
 */
async function streamAIResponse(run, gameResult, aiAction, res) {
  // 先发状态帧
  writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })

  // 流式生成 AI 文本
  let fullText = ''
  try {
    for await (const chunk of aiGateway.generateStream(aiAction, { run })) {
      fullText += chunk
      writeSSE(res, { type: 'chunk', data: { text: chunk } })
    }
  } catch (e) {
    // AI 调用失败时使用兜底文本
    fullText = getFallbackText(aiAction, run)
    writeSSE(res, { type: 'chunk', data: { text: fullText } })
  }

  stateMachine.addHistory(run, fullText)

  writeSSE(res, { type: 'done', data: { fullText } })
  writeDone(res)
}

/**
 * 玩家输入流式处理
 * 先执行游戏逻辑，再决定是否 AI 生成
 */
async function handleInputStream(run, res, input) {
  const gameResult = await gameEngine.handlePlayerInputState(run.runId, input)
  if (!gameResult || !gameResult.state) {
    writeDone(res)
    return
  }

  // 检查特殊事件（直接返回，无需 AI）
  if (['POKER', 'DESTINY'].includes(gameResult.eventType)) {
    writeSSE(res, { type: 'result', data: gameResult })
    writeDone(res)
    return
  }

  if (gameResult.eventType === 'LAYER_TRANSITION') {
    stateMachine.addHistory(run, gameResult.description)
    writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })
    writeSSE(res, { type: 'done', data: { fullText: gameResult.description } })
    writeDone(res)
    return
  }

  // 死亡
  if (gameResult.died) {
    writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })
    writeSSE(res, { type: 'done', data: { fullText: '你的意识在黑暗中崩溃，猛然惊醒。' } })
    writeDone(res)
    return
  }

  // 道具使用
  if (gameResult.type === 'ITEM_USED') {
    const text = gameResult.description || '道具使用成功。'
    writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })
    writeSSE(res, { type: 'done', data: { fullText: text } })
    writeDone(res)
    return
  }

  if (gameResult.noItem) {
    writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })
    writeSSE(res, { type: 'done', data: { fullText: '你翻了翻口袋，什么道具也没有。' } })
    writeDone(res)
    return
  }

  // 普通事件 → AI 流式生成
  const aiAction = mapActionToAI(gameResult.type || 'ENVIRONMENT')
  const aiContext = {
    run,
    playerInput: gameResult.playerInput || input,
    combatResult: gameResult.combatResult,
    scene: gameResult.scene,
  }

  // 先发状态帧
  writeSSE(res, { type: 'state', data: toStatePayload(gameResult) })

  // AI 流式生成
  let fullText = ''
  try {
    for await (const chunk of aiGateway.generateStream(aiAction, aiContext)) {
      fullText += chunk
      writeSSE(res, { type: 'chunk', data: { text: chunk } })
    }
  } catch (e) {
    fullText = getFallbackText(aiAction, run)
    writeSSE(res, { type: 'chunk', data: { text: fullText } })
  }

  stateMachine.addHistory(run, fullText)
  writeSSE(res, { type: 'done', data: { fullText } })
  writeDone(res)
}

// ============================================================
// 辅助函数
// ============================================================

function toStatePayload(gr) {
  return {
    state: gr.state,
    lucidity: gr.lucidity,
    maxLucidity: gr.maxLucidity,
    imagination: gr.imagination,
    maxImagination: gr.maxImagination,
    cognition: gr.cognition,
    items: gr.items,
    layer: gr.layer,
    eventType: gr.eventType,
    type: gr.type,
    effect: gr.effect,
    damageToPlayer: gr.damageToPlayer,
    enemyDefeated: gr.enemyDefeated,
    enemyHp: gr.enemyHp,
  }
}

function mapActionToAI(type) {
  const map = {
    COMBAT: 'COMBAT',
    SANITY_BREAK: 'SANITY_CHECK',
    ENCOUNTER: 'ENCOUNTER',
    ENVIRONMENT: 'ENVIRONMENT',
  }
  return map[type] || 'ENVIRONMENT'
}

function getFallbackText(action, run) {
  const fallbacks = {
    COMBAT: '战斗在迷雾中结束了。你气喘吁吁，但活了下来。',
    ENCOUNTER: '那个身影看了你一眼，然后消失在阴影中。',
    ENVIRONMENT: '梦境在继续。周围的景象缓慢变化着。',
    SANITY_CHECK: '梦境对你的狂妄做出了回应——一道裂痕出现在你脚下。',
  }
  return fallbacks[action] || '梦境仍在流转。'
}

module.exports = { handleStream }
