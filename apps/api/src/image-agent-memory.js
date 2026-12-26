import { z } from 'zod'

const fields = {
  subject: z.string().trim().min(1).max(180).describe('用户指定的画面主体'),
  style: z.string().trim().min(1).max(180).describe('用户指定的画风或工艺'),
  title: z.string().min(1).max(100).describe('用户明确提供的主标题原文'),
  preserve: z.string().trim().min(1).max(320).describe('用户要求后续保留的元素及限制'),
}

// elementIds is server-owned: the planner never writes it, the server records the knowledge used.
export const imageMemorySchema = z.strictObject({
  ...fields,
  elementIds: z.array(z.string().trim().min(1).max(80)).max(3),
}).partial()
export const imageMemoryChangesSchema = z.strictObject(Object.fromEntries(
  Object.entries(fields).map(([key, schema]) => [key, schema.nullable().optional()]),
))

export function specifiedImageText(prompt) {
  const pattern = /(?:^|[，。；！？、\n])\s*(主标题|副标题|标题|画面文字)\s*(?:写成|写上|写着|写|改成|改为|换成|换为|为|是)?\s*[:：]?\s*(?:「([^」\n]{1,100})」|『([^』\n]{1,100})』|“([^”\n]{1,100})”|"([^"\n]{1,100})")/g
  return [...prompt.matchAll(pattern)].slice(0, 3)
    .map(([, label, ...variants]) => ({ label, text: variants.find(Boolean) }))
}

export function specifiedTitle(imageText) {
  return imageText.find(({ label }) => label === '主标题' || label === '标题')?.text
}

export function updateImageMemory(memory, changes, imageText, elementIds = []) {
  const next = Object.fromEntries(
    Object.entries({ ...memory, ...changes }).filter(([, value]) => value != null),
  )
  const title = specifiedTitle(imageText)
  if (title) next.title = title
  if (elementIds.length) next.elementIds = elementIds
  else delete next.elementIds
  return next
}
