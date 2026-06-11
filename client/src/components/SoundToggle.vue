<template>
  <div class="sound-toggle">
    <button
      class="sound-btn"
      :title="muted ? '开启音效' : '关闭音效'"
      @click="handleToggle"
    >
      {{ muted ? '🔇' : '🔊' }}
    </button>
    <input
      v-if="!muted"
      type="range"
      class="volume-slider"
      min="0"
      max="1"
      step="0.05"
      :value="volume"
      @input="handleVolume"
      @click.stop
      title="音量"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useSound } from '../composables/useSound.js'

const { setVolume, toggleMute, isMuted, getVolume, initAudio } = useSound()

const muted = ref(false)
const volume = ref(0.5)

onMounted(() => {
  muted.value = isMuted()
  volume.value = getVolume()
})

function handleToggle() {
  initAudio()
  muted.value = toggleMute()
}

function handleVolume(e) {
  const val = parseFloat(e.target.value)
  volume.value = val
  setVolume(val)
}
</script>

<style scoped>
.sound-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sound-btn {
  width: 36px;
  height: 36px;
  min-width: 44px;
  min-height: 44px;
  border: 1px solid var(--border, #333);
  border-radius: 8px;
  background: var(--bg-card, #1a1a2e);
  color: var(--text-primary, #e0e0e0);
  cursor: pointer;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  padding: 0;
}

.sound-btn:hover {
  border-color: var(--accent-purple, #a78bfa);
  background: var(--bg-card-hover, #1e1e36);
  transform: scale(1.05);
}

.volume-slider {
  width: 80px;
  height: 4px;
  -webkit-appearance: none;
  appearance: none;
  background: var(--border, #333);
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}

.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-purple, #a78bfa);
  cursor: pointer;
  border: 2px solid transparent;
  transition: border-color 0.2s;
}

.volume-slider::-webkit-slider-thumb:hover {
  border-color: rgba(167, 139, 250, 0.5);
}

.volume-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--accent-purple, #a78bfa);
  cursor: pointer;
  border: none;
}

/* Responsive: 在窄屏上隐藏音量条 */
@media (max-width: 480px) {
  .volume-slider {
    display: none;
  }
}
</style>
