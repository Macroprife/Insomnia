/**
 * 游戏 API 路由
 */

const express = require('express')
const router = express.Router()
const gameEngine = require('../services/gameEngine')
const stateMachine = require('../services/stateMachine')
const database = require('../services/database')
const contentPool = require('../services/contentPool')
const metaProgress = require('../services/metaProgress')
const { handleStream } = require('./streamHandler')
const { GAME_STATES } = stateMachine

// ============================================================
// Meta / 大厅
// ============================================================

router.get('/anchors', (req, res) => {
  try {
    res.json({ success: true, anchors: contentPool.getAllAnchors() })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/traits', (req, res) => {
  try {
    res.json({ success: true, traits: contentPool.getAllTraits() })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/items', (req, res) => {
  try {
    res.json({ success: true, items: contentPool.getAllItems() })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/meta', (req, res) => {
  try {
    res.json({ success: true, meta: database.getMeta() })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/lobby', (req, res) => {
  try {
    res.json({
      success: true,
      lobby: metaProgress.getMetaSummary(),
      unlockables: metaProgress.getUnlockableContent(),
    })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/saves', (req, res) => {
  try {
    res.json({ success: true, saves: database.listGames(10) })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// 镜面大厅升级
// ============================================================

router.get('/mirror', (req, res) => {
  try {
    const summary = metaProgress.getMetaSummary()
    res.json({ success: true, dreamMemories: summary.dreamMemories, mirrorUpgrades: summary.mirrorUpgrades })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/mirror/purchase', (req, res) => {
  try {
    const { upgradeId } = req.body
    if (!upgradeId) return res.status(400).json({ success: false, error: '请指定升级ID' })
    res.json(metaProgress.purchaseMirrorUpgrade(upgradeId))
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/unlocks', (req, res) => {
  try {
    res.json({ success: true, unlockables: metaProgress.getUnlockableContent() })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// 游戏流程
// ============================================================

router.post('/new', (req, res) => {
  try {
    const { traits, traitId, anchorId } = req.body || {}
    const run = gameEngine.createGame({ traits, traitId, anchorId })
    res.json({
      success: true,
      runId: run.runId,
      state: run.state,
      lucidity: run.lucidity,
      maxLucidity: run.maxLucidity,
      imagination: run.imagination,
      maxImagination: run.maxImagination,
      items: run.items,
      trait: run.trait ? { id: run.trait.id, name: run.trait.name, icon: run.trait.icon, desc: run.trait.desc } : null,
      anchor: run.anchor ? { id: run.anchor.id, name: run.anchor.name, icon: run.anchor.icon, desc: run.anchor.desc } : null,
      message: '你闭上眼睛，意识开始下沉...',
    })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/enter', async (req, res) => {
  try {
    const result = await gameEngine.enterDream(req.params.runId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/explore', async (req, res) => {
  try {
    const result = await gameEngine.exploreNext(req.params.runId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// 玩家交互
// ============================================================

router.post('/:runId/use', async (req, res) => {
  try {
    const { itemId } = req.body
    if (!itemId) return res.status(400).json({ success: false, error: '请指定道具ID' })
    const result = await gameEngine.useItem(req.params.runId, itemId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/interact', async (req, res) => {
  try {
    const { detail } = req.body
    if (!detail) return res.status(400).json({ success: false, error: '请指定要调查的内容' })
    const result = await gameEngine.interactDetail(req.params.runId, detail)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/choice', async (req, res) => {
  try {
    const { choiceIndex, options } = req.body
    const result = await gameEngine.handleChoice(req.params.runId, choiceIndex, options)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/destiny', async (req, res) => {
  try {
    const { choiceIndex, destinyMoment } = req.body
    const result = await gameEngine.handleDestinyChoice(req.params.runId, choiceIndex, destinyMoment)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/burger', async (req, res) => {
  try {
    const result = await gameEngine.eatBurger(req.params.runId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// 赌坊
// ============================================================

router.post('/:runId/poker', async (req, res) => {
  try {
    const { bet } = req.body
    const result = await gameEngine.playPoker(req.params.runId, bet)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.post('/:runId/poker/leave', async (req, res) => {
  try {
    const result = await gameEngine.leavePoker(req.params.runId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// 惊醒 / 状态
// ============================================================

router.post('/:runId/awaken', async (req, res) => {
  try {
    const result = await gameEngine.awaken(req.params.runId)
    res.json({ success: true, ...result })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

router.get('/:runId/status', (req, res) => {
  try {
    const run = gameEngine.getGame(req.params.runId)
    if (!run) return res.status(404).json({ success: false, error: '游戏不存在' })
    res.json({
      success: true,
      state: run.state, layer: run.layer, room: run.room,
      lucidity: run.lucidity, imagination: run.imagination, cognition: run.cognition,
      items: run.items, roomCount: run.roomCount,
      trait: run.trait ? { id: run.trait.id, name: run.trait.name, icon: run.trait.icon, desc: run.trait.desc } : null,
    })
  } catch (e) {
    res.status(500).json({ success: false, error: e.message })
  }
})

// ============================================================
// SSE 流式探索
// ============================================================

router.post('/:runId/stream', handleStream)

module.exports = router
