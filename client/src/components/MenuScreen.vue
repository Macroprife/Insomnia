<template>
  <div class="menu-screen">
    <div class="menu-content">
      <h1 class="game-title">深层梦呓</h1>
      <p class="game-subtitle">Oneironaut</p>
      <p class="game-desc">你是一个"入梦者"——能自由进出他人梦境的人。<br>没人知道这些梦从何而来，也没人知道梦的最深处藏着什么。<br>你只是想进去看看。</p>

      <!-- 锚点选择 -->
      <div class="selection-section" v-if="anchors.length">
        <h3 class="section-title">入梦情绪</h3>
        <div class="option-grid">
          <button v-for="a in anchors" :key="a.id"
                  class="btn btn-option"
                  :class="{ selected: selectedAnchor === a.id }"
                  @click="selectedAnchor = a.id">
            <span class="option-icon">{{ a.icon }}</span>
            <span class="option-name">{{ a.name }}</span>
            <span class="option-desc">{{ a.desc }}</span>
          </button>
        </div>
      </div>

      <!-- 天赋选择 -->
      <div class="selection-section" v-if="traits.length">
        <h3 class="section-title">天赋</h3>
        <div class="option-grid">
          <button v-for="t in traits" :key="t.id"
                  class="btn btn-option"
                  :class="{ selected: selectedTrait === t.id }"
                  @click="selectedTrait = t.id">
            <span class="option-icon">{{ t.icon }}</span>
            <span class="option-name">{{ t.name }}</span>
            <span class="option-desc">{{ t.desc }}</span>
          </button>
        </div>
      </div>

      <div class="menu-actions">
        <button class="btn btn-primary" @click="$emit('start', { anchorId: selectedAnchor, traitId: selectedTrait })" :disabled="loading">
          {{ loading ? '正在入梦...' : '开始新游戏' }}
        </button>
        <button class="btn btn-secondary" @click="$emit('loadSaves')" :disabled="loading">
          继续游戏
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  loading: Boolean,
  anchors: { type: Array, default: () => [] },
  traits: { type: Array, default: () => [] },
})
const emit = defineEmits(['start', 'loadSaves'])

const selectedAnchor = ref(null)
const selectedTrait = ref(null)
</script>

<style scoped>
.menu-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow-y: auto;
}

.menu-content {
  text-align: center;
  max-width: 600px;
  padding: 40px;
}

.game-title {
  font-size: 64px;
  font-weight: 300;
  letter-spacing: 12px;
  margin-bottom: 8px;
  background: linear-gradient(135deg, var(--accent-purple), var(--accent-pink));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.game-subtitle {
  font-size: 18px;
  color: var(--text-secondary);
  letter-spacing: 8px;
  margin-bottom: 32px;
  font-style: italic;
}

.game-desc {
  color: var(--text-secondary);
  line-height: 1.8;
  margin-bottom: 32px;
  font-size: 15px;
}

.selection-section {
  margin-bottom: 24px;
  text-align: left;
}

.section-title {
  font-size: 14px;
  color: var(--accent-purple);
  margin-bottom: 12px;
  letter-spacing: 2px;
}

.option-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  padding: 10px 20px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  font-family: inherit;
  transition: all 0.2s ease;
}

.btn:hover:not(:disabled) {
  background: var(--bg-card-hover);
  border-color: var(--accent-purple);
}

.btn:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-option {
  flex: 1;
  min-width: 130px;
  text-align: center;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.btn-option.selected {
  border-color: var(--accent-purple);
  background: rgba(124, 58, 237, 0.15);
}

.option-icon { font-size: 24px; }
.option-name { font-size: 14px; font-weight: 500; }
.option-desc { font-size: 11px; color: var(--text-secondary); line-height: 1.4; }

.menu-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 8px;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-purple), var(--accent-blue));
  border: none;
  padding: 14px 32px;
  font-size: 16px;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
  transform: translateY(-1px);
}

.btn-secondary {
  padding: 14px 24px;
  font-size: 14px;
}

/* ── Responsive ── */
@media (max-width: 768px) {
  .menu-content {
    padding: 32px 24px;
    max-width: 500px;
  }

  .game-title {
    font-size: 48px;
    letter-spacing: 8px;
  }

  .game-subtitle {
    font-size: 16px;
    letter-spacing: 6px;
  }

  .game-desc {
    font-size: 14px;
  }

  .btn-option {
    min-width: 110px;
    padding: 10px;
  }
}

@media (max-width: 480px) {
  .menu-screen {
    padding: 16px;
  }

  .menu-content {
    padding: 24px 16px;
    max-width: 100%;
  }

  .game-title {
    font-size: 36px;
    letter-spacing: 6px;
  }

  .game-subtitle {
    font-size: 14px;
    letter-spacing: 4px;
    margin-bottom: 24px;
  }

  .game-desc {
    font-size: 13px;
    margin-bottom: 24px;
    line-height: 1.7;
  }

  .selection-section {
    margin-bottom: 20px;
  }

  .section-title {
    font-size: 13px;
  }

  .option-grid {
    flex-direction: column;
  }

  .btn-option {
    min-width: 0;
    width: 100%;
    padding: 14px 12px;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .option-icon {
    font-size: 20px;
  }

  .option-desc {
    width: 100%;
    font-size: 11px;
  }

  .menu-actions {
    flex-direction: column;
    gap: 10px;
  }

  .btn-primary {
    width: 100%;
    padding: 16px;
    font-size: 15px;
  }

  .btn-secondary {
    width: 100%;
    padding: 14px;
    font-size: 14px;
  }
}
</style>
