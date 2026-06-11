/**
 * SSE 流处理器
 * 封装 SSE 请求管理和帧解析，供 App.vue 使用
 */

/**
 * 创建 SSE 流请求
 * @param {string} url - API URL
 * @param {object} body - POST body
 * @param {object} handlers - { onState, onChunk, onDone, onError }
 * @param {object} [options] - { maxRetries, retryDelay }
 * @returns {{ promise: Promise, cancel: () => void }}
 */
export function createSSEStream(url, body, handlers, options = {}) {
  const { maxRetries = 2, retryDelay = 1000 } = options
  const controller = new AbortController()

  const promise = (async () => {
    let attempt = 0

    while (attempt <= maxRetries) {
      if (attempt > 0) {
        // 指数退避重试
        await new Promise(r => setTimeout(r, retryDelay * Math.pow(2, attempt - 1)))
      }

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let fullText = ''
        let done = false

        while (true) {
          const { done: streamDone, value } = await reader.read()
          if (streamDone) { done = true; break }

          buffer += decoder.decode(value, { stream: true })

          // SSE 规范：双换行 \n\n 分隔帧
          let boundary = buffer.indexOf('\n\n')
          while (boundary !== -1) {
            const frame = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)

            for (const line of frame.split('\n')) {
              const trimmed = line.trim()
              if (!trimmed || !trimmed.startsWith('data: ')) continue

              const payload = trimmed.slice(6)
              if (payload === '[DONE]') continue

              try {
                const msg = JSON.parse(payload)
                switch (msg.type) {
                  case 'state':
                    handlers.onState?.(msg.data)
                    break
                  case 'chunk':
                    fullText += msg.data.text
                    handlers.onChunk?.(msg.data.text)
                    break
                  case 'done':
                    handlers.onDone?.(fullText)
                    break
                  case 'result':
                    handlers.onResult?.(msg.data)
                    break
                  case 'error':
                    throw new Error(msg.data.error)
                }
              } catch (e) {
                if (e.name === 'SyntaxError') continue
                throw e
              }
            }

            boundary = buffer.indexOf('\n\n')
          }
        }

        if (done) return
      } catch (e) {
        if (e.name === 'AbortError') return
        // 最后一次重试也失败，报错
        if (attempt === maxRetries) {
          handlers.onError?.(e.message || '连接失败')
          return
        }
        attempt++
        continue
      }
    }
  })()

  return {
    promise,
    cancel: () => controller.abort(),
  }
}
