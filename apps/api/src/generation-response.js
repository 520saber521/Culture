import { stream } from 'hono/streaming'

const streamType = 'application/x-ndjson'

// Clients that accept NDJSON receive stage events while the image is planned, rendered and reviewed.
// Everyone else keeps the single JSON envelope. Errors raised before `run` keep their HTTP status.
export function generationResponse(c, run, message = '图像生成成功') {
  if (!(c.req.header('accept') || '').includes(streamType)) {
    return run(() => {}).then((data) => c.json({ code: 200, message, data, timestamp: Date.now() }))
  }
  c.header('Content-Type', `${streamType}; charset=utf-8`)
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Accel-Buffering', 'no')
  return stream(c, async (output) => {
    const write = (event) => output.write(`${JSON.stringify(event)}\n`).catch(() => {})
    // Keeps idle proxies from closing the connection during a long render.
    const heartbeat = setInterval(() => write({ type: 'ping' }), 10000)
    try {
      const data = await run((stage) => { write({ type: 'stage', stage }) })
      await write({ type: 'result', code: 200, message, data, timestamp: Date.now() })
    } catch (error) {
      const known = Number.isInteger(error?.status)
      if (!known) console.error(error)
      await write({
        type: 'error',
        code: known ? (error.code ?? error.status) : 500,
        message: known ? error.message : '服务器内部错误',
        timestamp: Date.now(),
      })
    } finally {
      clearInterval(heartbeat)
    }
  })
}
