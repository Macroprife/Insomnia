<template>
  <header class="status-bar status-bar-glow">
    <div class="status-item">
      <span class="status-icon">💤</span>
      <span class="status-label">清醒值</span>
      <div class="bar">
        <div class="bar-fill lucidity" :style="{ width: (state.lucidity / state.maxLucidity * 100) + '%' }"></div>
      </div>
      <span class="status-value">{{ state.lucidity }}/{{ state.maxLucidity }}</span>
    </div>
    <div class="status-item">
      <span class="status-icon">✨</span>
      <span class="status-label">想象力</span>
      <div class="bar">
        <div class="bar-fill imagination" :style="{ width: (state.imagination / state.maxImagination * 100) + '%' }"></div>
      </div>
      <span class="status-value">{{ state.imagination }}/{{ state.maxImagination }}</span>
    </div>
    <div class="status-item">
      <span class="status-icon">🔮</span>
      <span class="status-label">认知碎片</span>
      <span class="status-value cognition">{{ state.cognition }}</span>
    </div>
    <div class="status-item layer">
      <span class="status-icon">🌀</span>
      <span class="status-label">第{{ state.layer }}层梦境</span>
    </div>
    <div v-if="state.primaryPath" class="status-item">
      <span class="status-icon">{{ state.pathIcon }}</span>
      <span class="status-label">{{ state.pathName }}</span>
    </div>
  </header>
</template>

<script setup>
import { useGameState } from '../composables/useGameState.js'
const { state } = useGameState()
</script>

<style scoped>
.status-bar {
  display: flex;
  gap: 24px;
  padding: 12px 24px;
  background: rgba(18, 18, 30, 0.9);
  border-bottom: 1px solid var(--border);
  backdrop-filter: blur(10px);
  flex-wrap: wrap;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.status-icon { font-size: 16px; }
.status-label { color: var(--text-secondary); font-size: 12px; white-space: nowrap; }

.bar {
  width: 120px;
  height: 6px;
  background: var(--bg-dark);
  border-radius: 3px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.5s ease;
}

.bar-fill.lucidity { background: linear-gradient(90deg, var(--accent-purple), var(--accent-pink)); }
.bar-fill.imagination { background: linear-gradient(90deg, var(--accent-blue), var(--accent-green)); }

.status-value { font-family: monospace; font-size: 13px; min-width: 40px; }
.status-value.cognition { color: var(--accent-yellow); }
.layer { margin-left: auto; }

/* ── Glow effect ── */
.status-bar-glow {
  box-shadow: 0 0 12px rgba(124, 58, 237, 0.15);
  position: relative;
}

/* ── Responsive ── */
@media (max-width: 768px) {
  .status-bar {
    padding: 10px 16px;
    gap: 14px;
  }

  .bar {
    width: 80px;
  }

  .status-item {
    font-size: 13px;
  }

  .status-value {
    font-size: 12px;
    min-width: 32px;
  }
}

@media (max-width: 480px) {
  .status-bar {
    padding: 8px 12px;
    gap: 8px;
  }

  .status-item {
    font-size: 12px;
    gap: 4px;
  }

  .status-icon {
    font-size: 14px;
  }

  .status-label {
    font-size: 10px;
  }

  .bar {
    width: 60px;
    height: 5px;
  }

  .status-value {
    font-size: 10px;
    min-width: 28px;
  }

  .layer {
    margin-left: 0;
  }
}
</style>
