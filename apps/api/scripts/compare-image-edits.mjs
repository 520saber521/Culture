import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { generateImage, imageExtensions, imageRequest, validImageSignature } from '../src/image-generation.js'

const usage = '用法：npm run eval:image-edit -- <参考图> "<改图要求>" <原画幅，例如 1600x2560> [画稿记忆 JSON 文件]'

async function compare() {
  const [file, prompt, referenceSize, memoryFile] = process.argv.slice(2)
  if (file === '--help') {
    console.log(usage)
    return
  }
  if (!file || !prompt || !referenceSize) throw new Error(usage)
  if ((await stat(file)).size > 10 * 1024 * 1024) throw new Error('参考图需在 10 MB 以内。')
  const bytes = await readFile(file)
  const format = Object.keys(imageExtensions).find(type => validImageSignature(bytes, type))
  if (!format) throw new Error('请选择有效的 JPG、PNG 或 WebP 参考图。')
  const memory = memoryFile ? JSON.parse(await readFile(memoryFile, 'utf8')) : undefined
  const request = imageRequest(undefined, {
    agent: true, prompt, referenceSize, memory, image: `data:${format};base64,${bytes.toString('base64')}`,
  })
  if (!request.referenceSize) throw new Error('请选择画室支持的参考尺寸：2048x2048、1600x2560、2560x1600、2560x1440 或 1440x2560。')

  const outputDir = await mkdtemp(join(tmpdir(), 'cultural-image-edit-'))
  const report = {
    reference: resolve(file),
    prompt: request.prompt,
    referenceSize: request.referenceSize,
    memory: request.memory,
    planner: request.agentModel,
    renderer: request.imageModel,
    runs: [],
  }
  for (const [mode, useReferenceVision] of [['text', false], ['vision', true]]) {
    const startedAt = performance.now()
    try {
      const result = await generateImage({ ...request, useReferenceVision })
      const image = `${mode}.${imageExtensions[result.format]}`
      await writeFile(join(outputDir, image), result.bytes)
      report.runs.push({ mode, image, plan: result.plan, elapsedMs: Math.round(performance.now() - startedAt) })
    } catch (error) {
      report.runs.push({ mode, status: error.status ?? 500, message: error.message, elapsedMs: Math.round(performance.now() - startedAt) })
      process.exitCode = 1
    }
  }
  await writeFile(join(outputDir, 'comparison.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(outputDir)
}

compare().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
