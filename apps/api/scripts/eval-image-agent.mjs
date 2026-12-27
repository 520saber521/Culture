import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { generateImage, imageExtensions, imageRequest } from '../src/image-generation.js'
import {
  knowledgeChecks, knowledgeInstructions, selectKnowledge, specifiedPalette, strictPaletteRequirements,
} from '../src/cultural-knowledge.js'
import { carrierInstruction } from '../src/carrier-layouts.js'
import { imageReviewStats, imageUsageStats } from '../src/image-review-stats.js'

const usageText = [
  '用法：npm run eval:image-agent -- [--dry-run] [--only id1,id2] [--out ./dir]',
  '  --dry-run   仅校验知识匹配、色板规则与载体指令（不调用外部模型）',
  '  --only      只运行指定用例 ID（逗号分隔；改图用例会自动包含依赖用例）',
  '  --out       输出目录（默认创建系统临时目录）',
].join('\n')

function parseArgs(argv) {
  const options = { dryRun: false, only: null, out: '', help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--only' && argv[i + 1]) options.only = new Set(argv[++i].split(',').map(s => s.trim()).filter(Boolean))
    else if (arg === '--out' && argv[i + 1]) options.out = argv[++i]
  }
  return options
}

function selectCases(allCases, only) {
  if (!only) return allCases
  const needed = new Set(only)
  const byId = new Map(allCases.map((item) => [item.id, item]))
  for (const id of [...needed]) {
    let ref = byId.get(id)?.referenceFrom
    while (ref && !needed.has(ref)) {
      needed.add(ref)
      ref = byId.get(ref)?.referenceFrom
    }
  }
  return allCases.filter(({ id }) => needed.has(id))
}

async function run() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    console.log(usageText)
    return
  }

  const casesPath = new URL('../eval/image-agent-cases.json', import.meta.url)
  const allCases = JSON.parse(await readFile(casesPath, 'utf8'))
  const cases = selectCases(allCases, options.only)
  if (!cases.length) throw new Error('没有匹配到可运行的评测用例。')

  if (options.dryRun) {
    const simulatedMemory = new Map()
    let failures = 0
    const results = cases.map((item) => {
      const parentIds = item.referenceFrom ? (simulatedMemory.get(item.referenceFrom) || []) : []
      const knowledge = selectKnowledge({ prompt: item.prompt, atlasItemId: item.atlasItemId, memoryIds: parentIds })
      const elementIds = knowledge.map(({ id }) => id)
      const userPalette = specifiedPalette(item.prompt)
      const strict = strictPaletteRequirements(knowledge, { userPalette })
      const checks = knowledgeChecks(knowledge, { userPalette })
      simulatedMemory.set(item.id, elementIds)

      const issues = []
      if (JSON.stringify(elementIds) !== JSON.stringify(item.expect.elementIds)) {
        issues.push(`elementIds 期望 ${JSON.stringify(item.expect.elementIds)}，实际 ${JSON.stringify(elementIds)}`)
      }
      if (item.expect.strictPalette === true && !strict.length) issues.push('期望触发严格色板约束但未触发')
      if (item.expect.strictPalette === false && strict.length) issues.push('期望用户配色覆盖严格色板但未覆盖')
      if (item.carrier && !carrierInstruction(item.carrier)) issues.push(`无效载体 ${item.carrier}`)
      if (issues.length) failures++
      return {
        id: item.id,
        category: item.category,
        ok: issues.length === 0,
        elementIds,
        userPalette,
        strictPaletteCount: strict.length,
        checkCount: checks.length,
        hasInstructions: Boolean(knowledgeInstructions(knowledge, { userPalette })),
        issues,
      }
    })
    console.log(JSON.stringify({ mode: 'dry-run', total: results.length, passed: results.length - failures, failed: failures, results }, null, 2))
    if (failures) process.exitCode = 1
    return
  }

  const outDir = options.out ? resolve(options.out) : await mkdtemp(join(tmpdir(), 'cultural-image-agent-eval-'))
  await mkdir(outDir, { recursive: true })
  const artifacts = new Map()
  const runs = []

  for (const item of cases) {
    const parent = item.referenceFrom ? artifacts.get(item.referenceFrom) : null
    if (item.referenceFrom && !parent) {
      runs.push({ id: item.id, status: 'skipped', reason: `依赖用例 ${item.referenceFrom} 未产出参考图` })
      continue
    }
    const startedAt = performance.now()
    try {
      const request = imageRequest(undefined, {
        agent: true,
        prompt: item.prompt,
        atlasItemId: item.atlasItemId,
        carrier: item.carrier,
        ...(parent ? { image: parent.dataUrl, referenceSize: parent.size, memory: parent.memory } : {}),
      })
      const result = await generateImage(request)
      const ext = imageExtensions[result.format]
      const imageFile = `${item.id}.${ext}`
      await writeFile(join(outDir, imageFile), result.bytes)
      let alternateFile = null
      if (result.alternate) {
        alternateFile = `${item.id}-original.${imageExtensions[result.alternate.format]}`
        await writeFile(join(outDir, alternateFile), result.alternate.bytes)
      }
      artifacts.set(item.id, {
        dataUrl: `data:${result.format};base64,${result.encoded}`,
        size: result.plan?.size || '2048x2048',
        memory: result.plan?.memory || {},
      })
      runs.push({
        id: item.id,
        category: item.category,
        status: 'ok',
        image: imageFile,
        ...(alternateFile ? { alternateImage: alternateFile } : {}),
        plan: result.plan,
        usage: result.usage,
        elapsedMs: Math.round(performance.now() - startedAt),
      })
      console.log(`[ok] ${item.id} (${Math.round(performance.now() - startedAt)}ms) review=${JSON.stringify(result.plan?.review ?? null)}`)
    } catch (error) {
      runs.push({
        id: item.id,
        category: item.category,
        status: 'error',
        code: error.status ?? 500,
        message: error.message,
        elapsedMs: Math.round(performance.now() - startedAt),
      })
      console.error(`[err] ${item.id}: ${error.message}`)
      process.exitCode = 1
    }
  }

  const succeeded = runs.filter(({ status }) => status === 'ok')
  const report = {
    generatedAt: new Date().toISOString(),
    total: runs.length,
    succeeded: succeeded.length,
    reviewStats: imageReviewStats(succeeded.map(({ plan }) => ({ review: plan?.review, elementIds: plan?.elementIds }))),
    usageStats: imageUsageStats(succeeded.map(({ usage }) => ({ usage }))),
    runs,
  }
  await writeFile(join(outDir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(`\nReport written to: ${join(outDir, 'report.json')}`)
}

run().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
