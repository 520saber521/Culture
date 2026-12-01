import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { generateText, tool } from 'ai'
import { z } from 'zod'
import { AppError, env } from './lib.js'
import { imageCraftInstructions } from './image-craft-context.js'

const arkBaseUrl = 'https://ark.cn-beijing.volces.com/api/v3'
const imageSizes = {
  square: '2048x2048',
  portrait: '1600x2560',
  landscape: '2560x1600',
  wide: '2560x1440',
  tall: '1440x2560',
}
const planSchema = z.object({
  prompt: z.string().trim().min(1).max(2000).describe('保留创作者要求的完整生图或改图指令'),
  composition: z.enum(['square', 'portrait', 'landscape', 'wide', 'tall'])
    .describe('方形、5:8 竖幅、8:5 横幅、16:9 宽幅或 9:16 长竖幅'),
  changeAspectRatio: z.boolean().optional().describe('有参考图时，仅当用户明确要求改变画幅方向或比例才为 true'),
})

export const imageExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export function validImageSignature(bytes, type) {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  return type === 'image/webp' && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
}

export function imageRequest(c, body) {
  const apiKey = env(c, 'VOLCENGINE_API_KEY')?.trim()
  if (!apiKey || apiKey === 'xxx') throw new AppError(503, '图像生成服务未配置')
  const prompt = String(body.prompt || '').trim()
  if (!prompt || prompt.length > 2000) throw new AppError(400, '提示词长度应为 1-2000 个字符')
  if (body.agent !== undefined && typeof body.agent !== 'boolean') throw new AppError(400, '创作模式无效')
  const image = body.image == null ? '' : String(body.image)
  if (image) {
    const dataImage = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
    if (dataImage) {
      const encoded = dataImage[1]
      const padding = encoded.endsWith('==') ? 2 : Number(encoded.endsWith('='))
      if (Math.floor(encoded.length * 3 / 4) - padding > 10 * 1024 * 1024) {
        throw new AppError(400, '参考图需在 10 MB 以内')
      }
    } else {
      let url
      try { url = new URL(image) } catch { throw new AppError(400, '参考图地址无效') }
      if (url.protocol !== 'https:' || url.username || url.password || image.length > 2048 || /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(url.hostname)) {
        throw new AppError(400, '参考图地址无效')
      }
    }
  }
  return {
    apiKey, prompt, image,
    referenceSize: image && Object.values(imageSizes).includes(body.referenceSize) ? body.referenceSize : '',
    imageModel: env(c, 'VOLCENGINE_MODEL', 'doubao-seedream-4-5-251128'),
    agentModel: body.agent ? env(c, 'VOLCENGINE_AGENT_MODEL', 'doubao-seed-2-1-lite-260915') : null,
  }
}

async function planImage({ apiKey, prompt, image, referenceSize, agentModel }) {
  try {
    const ark = createOpenAICompatible({ name: 'ark', baseURL: arkBaseUrl, apiKey })
    const result = await generateText({
      model: ark.chatModel(agentModel),
      instructions: [
        '你负责把用户要求转成画室生图工具的指令。调用 generateImage 一次。',
        '保留用户明确要求的主体、数量、关系、画风、画面文字和禁止项。画面文字按原样保留。',
        '只补充有助于出图的构图、光线和材质。按用户要求选择构图，有明确比例时选择最接近的可用比例。',
        '海报没有指定比例且没有参考图时优先用竖幅，留出标题区域。用户没提供文字时，不自行编造标题、活动信息、印章或标志。',
        '有参考图时写清要改动的部分，保留未指定改变的主体、纹样、位置、文字和构图。已给参考图尺寸时沿用其比例，除非用户明确要求改变。',
        '你只知道有没有参考图和可能的尺寸。不要假设参考图具体画了什么，也不要编造文化史实。',
        imageCraftInstructions(prompt),
      ].filter(Boolean).join('\n'),
      prompt: `参考图：${image ? '有（随工具请求提交）' : '无'}${referenceSize ? `，尺寸 ${referenceSize}` : ''}\n用户要求：${prompt}`,
      tools: {
        generateImage: tool({
          description: '根据创作者的要求生成一张新图，或在用户提交的参考图上修改',
          inputSchema: planSchema,
        }),
      },
      toolChoice: { type: 'tool', toolName: 'generateImage' },
      providerOptions: { ark: { thinking: { type: 'disabled' }, parallel_tool_calls: false } },
      maxOutputTokens: 1800,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(12000),
    })
    const [call] = result.toolCalls
    if (result.toolCalls.length === 1 && call.toolName === 'generateImage') {
      const plan = planSchema.safeParse(call.input)
      if (plan.success) return plan.data
    }
  } catch {
    throw new AppError(502, '生图助手暂时无法整理画面，稍后重试或使用直接生成。')
  }
  throw new AppError(502, '生图助手没有给出有效的画面方案，请重试或使用直接生成。')
}

function renderPrompt(request, plan) {
  if (!plan) return request.prompt

  const titlePattern = /(?:^|[，。；！？、\n])\s*(主标题|副标题|标题|画面文字)\s*(?:写成|写上|写着|写|为|是)?\s*[:：]?\s*(?:「([^」\n]{1,100})」|『([^』\n]{1,100})』|“([^”\n]{1,100})”|"([^"\n]{1,100})")/g
  const exactText = [...request.prompt.matchAll(titlePattern)].slice(0, 3)
    .map(([, label, ...variants]) => `${label}逐字使用「${variants.find(Boolean)}」。`)
  const requirements = [
    request.image && '使用参考图，只执行本次指令明确要求的改动，保留其余主体、纹样、文字与构图。',
    ...exactText,
  ].filter(Boolean).join('\n')
  return requirements ? `${requirements}\n${plan.prompt.slice(0, 1999 - requirements.length)}` : plan.prompt
}

export async function generateImage(request) {
  // The server executes the validated tool call using only the supplied reference and configured provider.
  const plan = request.agentModel ? await planImage(request) : null
  const keepReferenceSize = plan && request.referenceSize && !plan.changeAspectRatio
  const size = keepReferenceSize ? request.referenceSize : imageSizes[plan?.composition ?? 'square']
  const prompt = renderPrompt(request, plan)
  let response
  try {
    response = await fetch(`${arkBaseUrl}/images/generations`, {
      method: 'POST',
      signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${request.apiKey}` },
      body: JSON.stringify({
        model: request.imageModel,
        prompt,
        ...(request.image ? { image: request.image } : {}),
        size,
        response_format: 'b64_json',
        watermark: true,
      }),
    })
  } catch {
    throw new AppError(502, '图像生成服务未能完成请求')
  }
  if (!response.ok) throw new AppError(502, '图像生成服务未能完成请求')
  const payload = await response.json().catch(() => null)
  const encoded = payload?.data?.[0]?.b64_json
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(16 * 1024 * 1024 / 3) * 4) {
    throw new AppError(502, '生成图片格式无效或体积过大')
  }
  let bytes
  try { bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)) }
  catch { throw new AppError(502, '生成图片格式无效') }
  const format = Object.keys(imageExtensions).find((mime) => validImageSignature(bytes, mime))
  if (!format) throw new AppError(502, '无法识别生成图片格式')
  return { bytes, encoded, format, plan: plan && { prompt, size } }
}
