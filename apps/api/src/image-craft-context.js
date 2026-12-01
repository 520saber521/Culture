// Visual cues adapted from apps/web/src/data/atlas/content.js and mediaSlots.js.
const craftGuides = [
  {
    topic: /云锦/,
    guidance: '南京云锦：表现丝线与金线的经纬交织、重复纹样的衔接和斜光下的光泽差异。可用侧光或织物特写让纹样和经纬可辨，按织造工艺表现，别把纹样画成印花或刺绣针脚。',
  },
  {
    topic: /苏绣|苏州刺绣/,
    guidance: '苏绣：表现顺着形体转折的细密丝线、同色丝线的深浅过渡，以及绣线与底料之间的细微层次。适合用近景展示线向和针脚，避免把绣面处理成平面印花。',
  },
]

export function imageCraftInstructions(prompt) {
  const guides = craftGuides.filter(({ topic }) => topic.test(prompt))
  if (!guides.length) return ''
  return [
    '以下是项目图鉴提供的工艺视觉参考。只用于用户明确要表现的工艺，用户的要求和排除项优先。不要把视觉参考写成历史说明、文物出处或海报文字。',
    ...guides.map(({ guidance }) => guidance),
  ].join('\n')
}
