<template>
  <div class="narrative-area" ref="narrativeArea" @click="handleClick">
    <div v-for="(msg, i) in messages" :key="i"
         class="narrative-message"
         :class="[msg.type, { 'is-typing': isAnimating(i), 'is-new': msg.isNew }]">
      <span class="message-icon">{{ msg.icon }}</span>
      <div class="message-text" v-html="getDisplayText(msg, i)"></div>
      <span v-if="isAnimating(i)" class="typewriter-cursor">▊</span>
    </div>
    <div v-if="loading" class="narrative-message system">
      <span class="message-icon">🌙</span>
      <div class="message-text typing">梦境正在编织中...</div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps({
  messages: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
})

const narrativeArea = ref(null)

// ── Typewriter state ──
const revealed = reactive({})       // { msgIndex: charCount }
const animating = reactive({})      // { msgIndex: true/false }
const animFrames = {}               // { msgIndex: requestAnimationFrame id }

// Determine if a message should animate
function shouldAnimate(msg) {
  if (!msg || !msg.isNew) return false
  if (msg.type === 'player') return false
  if (!msg.text || msg.text.length === 0) return false
  return true
}

function isAnimating(index) {
  return !!animating[index]
}

// Get the text to display (revealed portion if animating)
function getDisplayText(msg, index) {
  const count = revealed[index]
  if (count === undefined || count >= msg.text.length) return msg.text
  // Display up to the revealed character count
  return msg.text.substring(0, count)
}

// Start typewriter animation for a message
function startTypewriter(index) {
  const msg = props.messages[index]
  if (!shouldAnimate(msg)) {
    // Show instantly for player or non-new messages
    revealed[index] = msg.text.length
    return
  }

  const textLen = msg.text.length
  if (textLen === 0) {
    revealed[index] = 0
    return
  }

  revealed[index] = 0
  animating[index] = true
  msg.isNew = false

  let charIndex = 0
  let lastTime = 0
  const SPEED = 30 // ms per character

  function animate(time) {
    if (charIndex >= textLen) {
      revealed[index] = textLen
      animating[index] = false
      delete animFrames[index]
      scrollToBottom()
      return
    }

    if (!lastTime) lastTime = time
    const elapsed = time - lastTime
    const charsToAdd = Math.floor(elapsed / SPEED)

    if (charsToAdd > 0) {
      charIndex += charsToAdd
      lastTime = time
      revealed[index] = Math.min(charIndex, textLen)
      // Throttle scroll: only scroll every ~100ms of revealed content
      scrollToBottom()
    }

    animFrames[index] = requestAnimationFrame(animate)
  }

  animFrames[index] = requestAnimationFrame(animate)
}

// Click to skip all active animations
function handleClick(event) {
  // Only skip if we actually clicked on a typing message (not loading overlay, not buttons)
  const target = event.target.closest('.narrative-message')
  if (!target) return

  const hasActiveAnimations = Object.keys(animFrames).length > 0
  if (!hasActiveAnimations) return

  // Skip all active animations
  for (const idxStr of Object.keys(animFrames)) {
    const idx = parseInt(idxStr)
    if (animFrames[idx]) {
      cancelAnimationFrame(animFrames[idx])
      delete animFrames[idx]
    }
    const msg = props.messages[idx]
    if (msg) {
      revealed[idx] = msg.text.length
    }
    animating[idx] = false
  }
  scrollToBottom()
}

// ── Watch for new messages ──
watch(() => props.messages.length, (newLen, oldLen) => {
  if (newLen > oldLen) {
    for (let i = oldLen; i < newLen; i++) {
      startTypewriter(i)
    }
  }
  scrollToBottom()
})

// Also watch for text changes (streaming appends) on the last message
watch(() => {
  const msgs = props.messages
  if (msgs.length === 0) return ''
  return msgs[msgs.length - 1]?.text || ''
}, () => {
  scrollToBottom()
})

// ── Smooth scroll to bottom ──
function scrollToBottom() {
  nextTick(() => {
    if (narrativeArea.value) {
      narrativeArea.value.scrollTo({
        top: narrativeArea.value.scrollHeight,
        behavior: 'smooth',
      })
    }
  })
}

// ── Cleanup on unmount ──
onBeforeUnmount(() => {
  for (const key of Object.keys(animFrames)) {
    if (animFrames[key]) {
      cancelAnimationFrame(animFrames[key])
    }
  }
})

defineExpose({ scrollToBottom })
</script>

<style scoped>
.narrative-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px 32px;
  cursor: default;
}

.narrative-message {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  animation: fadeIn 0.5s ease;
}

/* Enhanced fade-in for new messages */
.narrative-message.is-new {
  animation: fadeInSlide 0.6s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes fadeInSlide {
  0% { opacity: 0; transform: translateY(15px); }
  60% { opacity: 1; }
  100% { opacity: 1; transform: translateY(0); }
}

.message-icon { font-size: 20px; flex-shrink: 0; margin-top: 2px; }
.message-text { font-size: 16px; line-height: 1.8; color: var(--text-primary); white-space: pre-wrap; }

/* Typewriter blinking cursor */
.typewriter-cursor {
  display: inline-block;
  font-size: 16px;
  line-height: 1.8;
  color: var(--accent-purple);
  animation: cursorBlink 0.8s step-end infinite;
  margin-left: 1px;
  align-self: flex-start;
  margin-top: 2px;
}

@keyframes cursorBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

/* Message type colors */
.narrative-message.system .message-text { color: var(--accent-purple); font-style: italic; }
.narrative-message.player .message-text { color: var(--accent-blue); }
.narrative-message.combat .message-text { color: var(--accent-red); }
.narrative-message.destiny .message-text { color: var(--accent-yellow); font-weight: 500; }
.narrative-message.poker .message-text { color: var(--accent-green); white-space: pre-line; }
.narrative-message.burger .message-text { color: var(--accent-yellow); font-style: italic; }
.narrative-message.environment .message-text { color: var(--text-primary); }

/* Typing indicator */
.typing::after {
  content: '...';
  animation: blink 1s infinite;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

/* ── Responsive overrides ── */
@media (max-width: 768px) {
  .narrative-area {
    padding: 16px 20px;
  }
  .message-text {
    font-size: 15px;
    line-height: 1.7;
  }
  .message-icon {
    font-size: 18px;
  }
  .narrative-message {
    gap: 10px;
  }
}

@media (max-width: 480px) {
  .narrative-area {
    padding: 12px 14px;
  }
  .message-text {
    font-size: 14px;
    line-height: 1.6;
  }
  .message-icon {
    font-size: 16px;
    margin-top: 1px;
  }
  .narrative-message {
    gap: 8px;
    margin-bottom: 12px;
  }
}
</style>
