/**
 * 深层梦呓 (Oneironaut) - 服务器入口
 * v0.2 - 加入中间件链、健康检查、优雅关闭
 */

require('dotenv').config()
const express = require('express')
const cors = require('cors')
const path = require('path')
const gameRoutes = require('./routes/game')
const { validateConfig } = require('./services/configValidator')

const app = express()
const PORT = process.env.PORT || 3001

// ============================================================
// 配置校验（启动时提示，不阻止启动）
// ============================================================
try { validateConfig() } catch (e) { console.warn('[配置]', e.message) }

// ============================================================
// 中间件链
// ============================================================

// CORS
app.use(cors())

// JSON 解析（限制大小防止滥用）
app.use(express.json({ limit: '16kb' }))

// 请求日志（开发友好）
if (process.env.NODE_ENV !== 'test') {
  app.use((req, res, next) => {
    const start = Date.now()
    res.on('finish', () => {
      const ms = Date.now() - start
      const log = `${req.method} ${req.originalUrl} → ${res.statusCode} [${ms}ms]`
      if (res.statusCode >= 400) console.warn(`[⚠️] ${log}`)
      else console.log(`[✓] ${log}`)
    })
    next()
  })
}

// ============================================================
// 路由
// ============================================================

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    uptime: process.uptime(),
    provider: (process.env.AI_PROVIDER || 'ollama') === 'ollama'
      ? `ollama:${process.env.OLLAMA_HOST || 'localhost'}:${process.env.OLLAMA_PORT || '11434'}`
      : process.env.AI_PROVIDER || 'not configured',
  })
})

// API 路由
app.use('/api/game', gameRoutes)

// 静态文件服务（生产环境）
app.use(express.static(path.join(__dirname, '../client/dist')))

// SPA fallback - Express 4 兼容
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'))
  }
})

// ============================================================
// 全局错误处理
// ============================================================
app.use((err, _req, res, _next) => {
  console.error('[❌] 未捕获错误:', err.message)
  console.error(err.stack)
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? '服务器内部错误' : err.message,
  })
})

// ============================================================
// 启动
// ============================================================
const server = app.listen(PORT, () => {
  console.log(`\n🌙 深层梦呓服务器运行在 http://localhost:${PORT}`)
  console.log(`📡 API: http://localhost:${PORT}/api/game`)
  console.log(`❤️  健康检查: http://localhost:${PORT}/api/health`)
  console.log()
})

// ============================================================
// 优雅关闭
// ============================================================
function shutdown(signal) {
  console.log(`\n[🛑] 收到 ${signal}，正在关闭服务器...`)
  server.close(() => {
    console.log('[✓] 服务器已关闭')
    process.exit(0)
  })
  // 5 秒强制退出
  setTimeout(() => {
    console.error('[⚠️] 强制关闭超时')
    process.exit(1)
  }, 5000)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('uncaughtException', (err) => {
  console.error('[❌] 未捕获异常:', err)
  shutdown('uncaughtException')
})
