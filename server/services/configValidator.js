/**
 * 配置校验
 * 检查 .env 配置完整性和合理性
 */

const REQUIRED_KEYS = {
  ollama: ['OLLAMA_HOST', 'OLLAMA_PORT', 'OLLAMA_MODEL'],
  deepseek: ['DEEPSEEK_API_KEY', 'DEEPSEEK_MODEL'],
  openrouter: ['OPENROUTER_API_KEY', 'OPENROUTER_MODEL'],
}

function validateConfig() {
  const provider = process.env.AI_PROVIDER || 'ollama'
  const required = REQUIRED_KEYS[provider]

  if (!required) {
    console.warn(`[配置] 未知的 AI_PROVIDER="${provider}"，支持: ${Object.keys(REQUIRED_KEYS).join(', ')}`)
    return
  }

  const missing = required.filter(k => !process.env[k])
  if (missing.length > 0) {
    const msg = `AI_PROVIDER="${provider}" 缺少配置项: ${missing.join(', ')}。请在 .env 中补充。`
    console.warn(`[配置] ⚠️ ${msg}`)
  }

  // 端口校验
  const port = parseInt(process.env.PORT || '3001', 10)
  if (port < 1024 || port > 65535) {
    console.warn(`[配置] ⚠️ PORT=${port} 超出范围 (1024-65535)，将使用默认值 3001`)
  }
}

module.exports = { validateConfig }
