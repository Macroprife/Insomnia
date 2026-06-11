<template>
  <div class="game-container">
    <div class="sound-controls"><SoundToggle /></div>

    <PlayerStatus v-if="state.gameState !== 'MENU'" />

    <!-- 道具栏 -->
    <div v-if="state.gameState === 'PLAYING' && state.items.length" class="items-bar">
      <button v-for="itemId in state.items" :key="itemId"
              class="item-btn" :title="getItemLabel(itemId)"
              @click="submitInput('使用' + getItemLabel(itemId))"
              :disabled="state.loading">
        {{ getItemIcon(itemId) }}
      </button>
    </div>

    <!-- 敌人血条 -->
    <div v-if="state.gameState === 'PLAYING' && state.enemyHp > 0" class="enemy-bar">
      <span class="enemy-label">👹 梦魇</span>
      <div class="bar">
        <div class="bar-fill enemy" :style="{ width: pct(state.enemyHp, state.enemyMaxHp) }"></div>
      </div>
      <span class="enemy-hp">{{ state.enemyHp }}/{{ state.enemyMaxHp }}</span>
    </div>

    <main class="game-main">
      <div v-if="state.showSaves" class="saves-overlay" @click.self="state.showSaves = false">
        <div class="saves-panel">
          <h3>存档列表</h3>
          <div v-if="state.saves.length === 0" class="saves-empty">暂无存档</div>
          <div v-for="save in state.saves" :key="save.run_id" class="save-item">
            <span>第{{ save.layer }}层 · {{ save.room_count }}间 · {{ save.cognition }}碎片</span>
            <span class="save-time">{{ new Date(save.updated_at).toLocaleString() }}</span>
          </div>
          <button class="btn btn-secondary" @click="state.showSaves = false">关闭</button>
        </div>
      </div>

      <MenuScreen v-if="state.gameState === 'MENU'"
                  :loading="state.loading"
                  :anchors="state.anchors"
                  :traits="state.traits"
                  @start="startNewGame"
                  @loadSaves="loadSaves" />

      <div v-else-if="state.gameState === 'PLAYING'" class="play-screen">
        <GameLog ref="gameLog" :messages="state.messages" :loading="state.loading" />
        <ActionPanel :options="state.currentOptions" :loading="state.loading"
                     @select="selectOption" @submit="submitInput" />
      </div>

      <AwakeningScreen v-else-if="state.gameState === 'AWAKENING'"
                       :description="state.awakeningDesc"
                       :summary="state.summary"
                       @backToMenu="goToMenu" />
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import PlayerStatus from './components/PlayerStatus.vue'
import GameLog from './components/GameLog.vue'
import ActionPanel from './components/ActionPanel.vue'
import MenuScreen from './components/MenuScreen.vue'
import AwakeningScreen from './components/AwakeningScreen.vue'
import SoundToggle from './components/SoundToggle.vue'
import { useGameState } from './composables/useGameState.js'
import { useGameApi } from './composables/useGameApi.js'
import { useSound } from './composables/useSound.js'
import { createSSEStream } from './composables/useSSEStream.js'

const {
  state, updateStats, addMessage, goToAwakening, goToMenu,
  goToPlaying, setPath, setAnchors, setTraits, setSaves,
} = useGameState()
const api = useGameApi()
const sfx = useSound()
const gameLog = ref(null)
const API = '/api/game'

let audioReady = false

const ITEM_LABELS = {
  DREAM_CATCHER: { icon: '🕸️', name: '捕梦网' },
  MOON_STONE: { icon: '🌙', name: '月光石' },
  MEMORY_SHARD: { icon: '💎', name: '记忆碎片' },
  SMOKE_BOMB: { icon: '💨', name: '烟雾弹' },
  MIRROR_SHARD: { icon: '🪞', name: '真相碎片' },
  LUCID_POTION: { icon: '🧪', name: '清醒药剂' },
}
function getItemIcon(id) { return ITEM_LABELS[id]?.icon || '❓' }
function getItemLabel(id) { return ITEM_LABELS[id]?.name || '未知道具' }
function pct(cur, max) { return max > 0 ? (cur / max * 100) + '%' : '0%' }

// ── 初始化 ──
onMounted(async () => {
  try {
    const [anchors, traits] = await Promise.all([api.fetchAnchors(), api.fetchTraits()])
    setAnchors(anchors)
    setTraits(traits)
  } catch (e) {
    console.error('加载开局选项失败:', e)
  }
})

// ── 选项预设 ──
function setExploreOptions() {
  state.currentOptions = [
    { text: '继续深入', action: 'explore' },
    { text: '仔细观察周围', action: 'explore' },
    { text: '上前对话', action: 'interact' },
    { text: '🍔 吃个汉堡', action: 'eat_burger' },
    { text: '尝试醒来', action: 'awaken' },
  ]
}

function setPokerOptions() {
  state.currentOptions = [
    { text: '下注 20 认知碎片', action: 'poker', bet: 20 },
    { text: '下注 50 认知碎片', action: 'poker', bet: 50 },
    { text: '下注 100 认知碎片', action: 'poker', bet: 100 },
    { text: '离开赌坊', action: 'leave_poker' },
  ]
}

// ── 命运抉择 ──
function showDestinyMoment(moment) {
  state.currentDestiny = moment
  state.currentOptions = moment.choices.map((c, i) => ({
    text: c.text,
    action: 'destiny',
    index: i,
  }))
  addMessage('environment', '⭐', `【${moment.title}】\n\n${moment.description}`)
}

// ── 核心流程 ──
async function startNewGame(options = {}) {
  state.loading = true
  try {
    audioReady = !!sfx.initAudio()
    sfx.playAmbient()
    const data = await api.startNewGame(options)
    goToPlaying(data.runId, data.lucidity, data.imagination, data.maxLucidity, data.maxImagination, data.items)
    addMessage('system', '🌙', data.message)
    const ed = await api.enterDream(state.runId)
    updateStats(ed)
    addMessage('environment', '🌀', ed.description)
    setExploreOptions()
  } catch (e) {
    addMessage('system', '❌', '入梦失败：' + e.message)
  } finally {
    state.loading = false
  }
}

async function loadSaves() {
  try {
    setSaves(await api.fetchSaves())
    state.showSaves = true
  } catch (e) {
    addMessage('system', '❌', '加载存档失败：' + e.message)
  }
}

// ── 通用 SSE 流处理 ──
function createStream$1(action, body, extraHandlers = {}) {
  return new Promise((resolve, reject) => {
    let prevLucidity = state.lucidity
    let hasPlayedCombat = false

    createSSEStream(`${API}/${state.runId}/stream`, { action, ...body }, {
      onState(data) {
        const oldLuci = prevLucidity
        prevLucidity = state.lucidity
        updateStats(data)

        if (audioReady && (data.type === 'COMBAT' || data.eventType === 'COMBAT') && !hasPlayedCombat) {
          sfx.playCombat(); hasPlayedCombat = true
        }
        if (audioReady && data.eventType === 'LAYER_TRANSITION') sfx.playAwaken()
        if (audioReady && data.lucidity !== undefined) {
          const diff = data.lucidity - oldLuci
          if (diff > 1) sfx.playHeal()
          else if (diff < -1) sfx.playDamage()
        }
        if (audioReady && data.items && data.items.length > (state.items?.length || 0)) sfx.playItemPickup()
        if (data.enemyHp !== undefined) {
          state.enemyHp = data.enemyHp
          state.enemyDefeated = data.enemyDefeated || false
        }

        extraHandlers.onState?.(data)
      },
      onChunk(text) {
        const last = state.messages[state.messages.length - 1]
        if (last) {
          if (audioReady && Math.random() < 0.08) sfx.playTypewriter()
          last.text += text
        }
        extraHandlers.onChunk?.(text)
      },
      onResult(data) {
        if (data.eventType === 'DESTINY' && data.destinyMoment) {
          showDestinyMoment(data.destinyMoment)
          return
        }
        if (data.description) {
          addMessage('environment', '🌀', data.description)
        }
        extraHandlers.onResult?.(data)
      },
      onDone(fullText) {
        setExploreOptions()
        extraHandlers.onDone?.(fullText)
        resolve()
      },
      onError(msg) {
        addMessage('system', '❌', msg)
        extraHandlers.onError?.(msg)
        reject(new Error(msg))
      },
    }, { maxRetries: 1 })
  })
}

// ── 提交玩家输入 ──
async function submitInput(text) {
  addMessage('player', '👤', text)
  state.loading = true
  try {
    await createStream$1('input', { input: text })
  } catch (e) {
    // 错误已通过 onError 处理
  } finally {
    state.loading = false
  }
}

// ── 选项处理 ──
async function selectOption(index) {
  if (state.loading) return
  const opt = state.currentOptions[index]
  if (!opt) return

  addMessage('player', '👤', opt.text)
  state.loading = true

  try {
    switch (opt.action) {
      case 'explore': {
        await createStream$1('explore', {}, {})
        break
      }
      case 'destiny':
        await handleDestiny(opt.index)
        break
      case 'poker':
        await handlePoker(opt.bet)
        break
      case 'eat_burger':
        await handleBurger()
        break
      case 'leave_poker':
        await handleLeavePoker()
        break
      case 'awaken':
        await handleAwakening()
        break
      default:
        await createStream$1('input', { input: opt.text })
    }
  } catch (e) {
    // 错误已通过 onError 处理
  } finally {
    state.loading = false
  }
}

async function handlePoker(bet) {
  if (audioReady) {
    sfx.playPokerCard()
    setTimeout(() => sfx.playPokerCard(), 150)
  }
  const data = await api.playPoker(state.runId, bet)
  updateStats(data)

  if (audioReady) {
    if (data.result > 0) sfx.playLevelUp()
    else if (data.result < 0) sfx.playDamage()
  }

  if (data.droppedItem) {
    addMessage('system', '🎁', `获得签名信物：[${data.droppedItem.icon}] ${data.droppedItem.name}！`)
    if (audioReady) sfx.playItemPickup()
  }

  const ri = data.isRematch ? '（再次相遇）' : ''
  const riIcon = data.result > 0 ? '🎉' : data.result < 0 ? '😢' : '🤝'
  const riText = data.result > 0 ? `赢了 ${data.reward} 认知碎片！` : data.result < 0 ? `输了 ${Math.abs(data.reward)} 认知碎片...` : '平局'
  addMessage('poker', riIcon,
    `${data.npcIcon || '🃏'} ${data.npcName}${ri}（${data.npcPersonality || ''}）
${data.npcCards}（${data.npcHand}）

你
${data.playerCards}（${data.playerHand}）

${riText}
${data.dialogue}`)
  setPokerOptions()
}

async function handleBurger() {
  const data = await api.eatBurger(state.runId)
  updateStats(data)
  addMessage('burger', '🍔', data.description)
  setPokerOptions()
}

async function handleLeavePoker() {
  const data = await api.leavePoker(state.runId)
  addMessage('environment', '🚪', data.description)
  setExploreOptions()
}

async function handleAwakening() {
  if (audioReady) { sfx.stopAmbient(); sfx.playAwaken() }
  try {
    const data = await api.awaken(state.runId)
    goToAwakening(data.description, data.summary)
  } catch {
    goToAwakening('你猛然惊醒，浑身冷汗。梦中的细节正在迅速消散...', {
      layers: state.layer, rooms: 0, cognition: state.cognition,
    })
  }
}

async function handleDestiny(index) {
  if (!state.currentDestiny) return
  const data = await api.selectDestiny(state.runId, index, state.currentDestiny)
  updateStats(data)
  addMessage('destiny', '⭐', data.description)
  if (data.primaryPath) setPath(data.primaryPath)
  state.currentDestiny = null
  setExploreOptions()
}
</script>

<style scoped>
.game-container {
  display: flex; flex-direction: column; height: 100vh; position: relative; z-index: 1;
}
.game-main { flex: 1; overflow: hidden; }
.play-screen { display: flex; flex-direction: column; height: 100%; }
.items-bar {
  display: flex; gap: 8px; padding: 8px 24px;
  background: rgba(18, 18, 30, 0.9); border-bottom: 1px solid var(--border);
  overflow-x: auto;
}
.item-btn {
  width: 36px; height: 36px; min-width: 44px; min-height: 44px;
  border: 1px solid var(--border); border-radius: 8px;
  background: var(--bg-card); cursor: pointer; font-size: 18px;
  transition: all 0.2s ease;
  display: flex; align-items: center; justify-content: center;
}
.item-btn:hover:not(:disabled) { border-color: var(--accent-purple); transform: scale(1.1); }
.item-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.enemy-bar {
  display: flex; align-items: center; gap: 12px;
  padding: 6px 24px; background: rgba(30, 10, 10, 0.9);
  border-bottom: 1px solid rgba(239, 68, 68, 0.3);
}
.enemy-label { font-size: 13px; color: var(--accent-red); }
.enemy-hp { font-family: monospace; font-size: 12px; color: var(--accent-red); }
.bar { flex: 1; max-width: 200px; height: 6px; background: var(--bg-dark); border-radius: 3px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 3px; transition: width 0.5s ease; }
.bar-fill.enemy { background: linear-gradient(90deg, var(--accent-red), #f87171); }
.saves-overlay {
  position: absolute; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.8); display: flex; align-items: center; justify-content: center; z-index: 10;
}
.saves-panel { background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px; padding: 24px; max-width: 400px; width: 90%; }
.saves-panel h3 { margin-bottom: 16px; color: var(--accent-purple); }
.saves-empty { color: var(--text-secondary); padding: 16px 0; text-align: center; }
.save-item { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--border); font-size: 13px; }
.save-time { color: var(--text-secondary); font-size: 11px; }
.btn { padding: 10px 20px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); color: var(--text-primary); cursor: pointer; font-size: 14px; font-family: inherit; transition: all 0.2s ease; }
.btn:hover:not(:disabled) { background: var(--bg-card-hover); border-color: var(--accent-purple); }
.btn-secondary { margin-top: 16px; width: 100%; }
.sound-controls { position: absolute; top: 8px; right: 8px; z-index: 100; }

@media (max-width: 768px) {
  .items-bar { padding: 8px 16px; gap: 6px; }
  .enemy-bar { padding: 6px 16px; }
  .saves-panel { width: 95%; padding: 20px; }
}
@media (max-width: 480px) {
  .items-bar { padding: 6px 12px; gap: 4px; }
  .enemy-bar { padding: 4px 12px; gap: 8px; }
  .enemy-bar .bar { max-width: 120px; }
  .saves-panel { width: 98%; padding: 16px; border-radius: 8px; }
  .save-item { font-size: 12px; flex-direction: column; gap: 4px; }
  .save-time { font-size: 10px; }
}
</style>
