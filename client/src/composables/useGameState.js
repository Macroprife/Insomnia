/**
 * 游戏状态管理
 */
import { reactive, computed } from 'vue'

const state = reactive({
  gameState: 'MENU', // MENU | PLAYING | AWAKENING
  runId: null,
  loading: false,
  messages: [],
  currentOptions: [],
  lucidity: 100,
  maxLucidity: 100,
  imagination: 20,
  maxImagination: 20,
  cognition: 0,
  layer: 1,
  items: [],
  enemyHp: 0,
  enemyMaxHp: 0,
  enemyDefeated: false,
  awakeningDesc: '',
  summary: { layers: 0, rooms: 0, cognition: 0 },
  primaryPath: null,
  pathIcon: '',
  pathName: '',
  currentDestiny: null,
  // 开局选择
  anchors: [],
  traits: [],
  selectedAnchor: null,
  selectedTrait: null,
  // 存档
  saves: [],
  showSaves: false,
})

const pathInfo = computed(() => {
  const map = {
    WEALTH: ['💰', '黄金之路'],
    POWER: ['👑', '权柄之路'],
    ARCANE: ['🔮', '异能之路'],
    TRUTH: ['👁️', '真相之路'],
  }
  return state.primaryPath ? map[state.primaryPath] || ['🌙', '未知之路'] : null
})

export function useGameState() {
  function updateStats(data) {
    if (data.lucidity !== undefined) state.lucidity = data.lucidity
    if (data.imagination !== undefined) state.imagination = data.imagination
    if (data.cognition !== undefined) state.cognition = data.cognition
    if (data.layer !== undefined) state.layer = data.layer
    if (data.maxLucidity !== undefined) state.maxLucidity = data.maxLucidity
    if (data.maxImagination !== undefined) state.maxImagination = data.maxImagination
    if (data.items !== undefined) state.items = data.items
    if (data.enemyHp !== undefined) state.enemyHp = data.enemyHp
    if (data.enemyDefeated !== undefined) state.enemyDefeated = data.enemyDefeated
  }

  function addMessage(type, icon, text) {
    state.messages.push({ type, icon, text, isNew: true })
  }

  function resetMessages() {
    state.messages = []
    state.currentOptions = []
  }

  function setPath(path) {
    state.primaryPath = path
    if (path && pathInfo.value) {
      state.pathIcon = pathInfo.value[0]
      state.pathName = pathInfo.value[1]
    }
  }

  function goToAwakening(description, summary) {
    state.awakeningDesc = description
    state.summary = summary
    state.gameState = 'AWAKENING'
  }

  function goToMenu() {
    state.gameState = 'MENU'
  }

  function goToPlaying(runId, lucidity, imagination, maxLucidity, maxImagination, items) {
    state.runId = runId
    state.lucidity = lucidity
    state.imagination = imagination
    if (maxLucidity) state.maxLucidity = maxLucidity
    if (maxImagination) state.maxImagination = maxImagination
    if (items) state.items = items
    state.enemyHp = 0
    state.enemyDefeated = false
    resetMessages()
    state.gameState = 'PLAYING'
  }

  function setAnchors(anchors) { state.anchors = anchors }
  function setTraits(traits) { state.traits = traits }
  function selectAnchor(id) { state.selectedAnchor = id }
  function selectTrait(id) { state.selectedTrait = id }
  function setSaves(saves) { state.saves = saves }
  function toggleSaves() { state.showSaves = !state.showSaves }

  return {
    state,
    updateStats,
    addMessage,
    resetMessages,
    setPath,
    goToAwakening,
    goToMenu,
    goToPlaying,
    setAnchors,
    setTraits,
    selectAnchor,
    selectTrait,
    setSaves,
    toggleSaves,
  }
}
