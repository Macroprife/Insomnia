<template>
  <div class="action-area">
    <!-- 固定选项 -->
    <div v-if="options.length > 0" class="fixed-options">
      <button v-for="(opt, i) in options" :key="i"
              class="btn btn-option"
              @click="$emit('select', i)"
              :disabled="loading">
        {{ opt.text }}
      </button>
    </div>

    <!-- 自由输入 -->
    <div class="free-input">
      <input type="text"
             v-model="input"
             @keyup.enter="submit"
             placeholder="你想做什么..."
             :disabled="loading"
             class="input-field" />
      <button class="btn btn-send" @click="submit" :disabled="loading || !input.trim()">
        ↵
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  options: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'submit'])
const input = ref('')

function submit() {
  const text = input.value.trim()
  if (!text) return
  emit('submit', text)
  input.value = ''
}
</script>

<style scoped>
.action-area {
  padding: 16px 32px 24px;
  background: rgba(18, 18, 30, 0.9);
  border-top: 1px solid var(--border);
  backdrop-filter: blur(10px);
}

.fixed-options {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.btn {
  padding: 10px 20px;
  min-width: 44px;
  min-height: 44px;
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

.btn-option { flex: 1; min-width: 120px; text-align: center; }

.free-input { display: flex; gap: 8px; }

.input-field {
  flex: 1;
  padding: 12px 16px;
  min-height: 44px;
  background: var(--bg-dark);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 15px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.2s ease;
}

.input-field:focus { border-color: var(--accent-purple); }
.input-field::placeholder { color: var(--text-secondary); }
.btn-send { padding: 12px 16px; font-size: 18px; min-width: 44px; min-height: 44px; }

/* ── Responsive ── */
@media (max-width: 768px) {
  .action-area {
    padding: 12px 20px 20px;
  }

  .fixed-options {
    gap: 6px;
  }

  .btn-option {
    min-width: calc(50% - 3px);
    padding: 12px 14px;
  }
}

@media (max-width: 480px) {
  .action-area {
    padding: 10px 12px 16px;
  }

  .fixed-options {
    flex-direction: column;
    gap: 6px;
  }

  .btn-option {
    width: 100%;
    min-width: 0;
    padding: 14px;
    font-size: 15px;
  }

  .free-input {
    gap: 6px;
  }

  .input-field {
    padding: 10px 12px;
    font-size: 14px;
  }

  .btn-send {
    padding: 10px 14px;
    font-size: 16px;
  }
}
</style>
