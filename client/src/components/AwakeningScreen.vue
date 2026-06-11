<template>
  <div class="awakening-screen">
    <div class="awakening-content">
      <h2 class="awakening-title">猛然惊醒</h2>
      <p class="awakening-desc" v-html="description"></p>
      <div class="awakening-summary">
        <div class="summary-item">
          <span class="summary-label">探索层数</span>
          <span class="summary-value">{{ summary.layers }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">房间数</span>
          <span class="summary-value">{{ summary.rooms }}</span>
        </div>
        <div class="summary-item">
          <span class="summary-label">认知碎片</span>
          <span class="summary-value">{{ summary.cognition }}</span>
        </div>
      </div>
      <button class="btn btn-primary" @click="$emit('backToMenu')">
        再次入梦
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  description: { type: String, default: '' },
  summary: { type: Object, default: () => ({ layers: 0, rooms: 0, cognition: 0 }) },
})
defineEmits(['backToMenu'])
</script>

<style scoped>
.awakening-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.awakening-content {
  text-align: center;
  max-width: 500px;
  padding: 40px;
}

.awakening-title {
  font-size: 36px;
  margin-bottom: 24px;
  color: var(--accent-pink);
}

.awakening-desc {
  color: var(--text-secondary);
  line-height: 1.8;
  margin-bottom: 32px;
}

.awakening-summary {
  display: flex;
  gap: 24px;
  justify-content: center;
  margin-bottom: 32px;
}

.summary-item { text-align: center; }
.summary-label { display: block; font-size: 12px; color: var(--text-secondary); margin-bottom: 4px; }
.summary-value { font-size: 24px; color: var(--accent-purple); font-family: monospace; }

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

/* ── Responsive ── */
@media (max-width: 768px) {
  .awakening-content {
    padding: 32px 24px;
    max-width: 450px;
  }

  .awakening-title {
    font-size: 30px;
  }
}

@media (max-width: 480px) {
  .awakening-screen {
    padding: 20px;
  }

  .awakening-content {
    padding: 24px 16px;
    max-width: 100%;
  }

  .awakening-title {
    font-size: 26px;
    margin-bottom: 20px;
  }

  .awakening-desc {
    font-size: 14px;
    line-height: 1.7;
  }

  .awakening-summary {
    flex-direction: column;
    gap: 16px;
  }

  .summary-value {
    font-size: 20px;
  }

  .btn-primary {
    width: 100%;
    padding: 16px;
    font-size: 15px;
  }
}
</style>
