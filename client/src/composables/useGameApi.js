/**
 * 游戏 API 调用（非流式）
 * 流式 SSE 请使用 useSSEStream.js
 */
const API = '/api/game'

export function useGameApi() {

  async function fetchAnchors() {
    const res = await fetch(`${API}/anchors`)
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data.anchors
  }

  async function fetchTraits() {
    const res = await fetch(`${API}/traits`)
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data.traits
  }

  async function fetchSaves() {
    const res = await fetch(`${API}/saves`)
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data.saves
  }

  async function startNewGame(options = {}) {
    const res = await fetch(`${API}/new`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function enterDream(runId) {
    const res = await fetch(`${API}/${runId}/enter`, { method: 'POST' })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function awaken(runId) {
    const res = await fetch(`${API}/${runId}/awaken`, { method: 'POST' })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function playPoker(runId, bet) {
    const res = await fetch(`${API}/${runId}/poker`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bet }),
    })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function eatBurger(runId) {
    const res = await fetch(`${API}/${runId}/burger`, { method: 'POST' })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function leavePoker(runId) {
    const res = await fetch(`${API}/${runId}/poker/leave`, { method: 'POST' })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  async function selectDestiny(runId, choiceIndex, destinyMoment) {
    const res = await fetch(`${API}/${runId}/destiny`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ choiceIndex, destinyMoment }),
    })
    const data = await res.json()
    if (!data.success) throw new Error(data.error)
    return data
  }

  return {
    fetchAnchors,
    fetchTraits,
    fetchSaves,
    startNewGame,
    enterDream,
    awaken,
    playPoker,
    eatBurger,
    leavePoker,
    selectDestiny,
  }
}
