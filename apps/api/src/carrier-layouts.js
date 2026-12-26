// Layout rules for the cultural products previewed in MockupPreviewModal.vue.
export const carrierLayouts = {
  fan: { name: '江南折扇', composition: 'wide', rule: '横向宽幅，主体集中在中上部的扇形弧带内，下方中央收拢处留白，避免关键元素落在两下角。' },
  tote: { name: '棉麻托特包', composition: 'square', rule: '居中的独立图案，四周留出充足空白，纯色或浅色素底，轮廓清晰便于丝网印制，不铺满全画面。' },
  bookmark: { name: '宣纸书签', composition: 'tall', rule: '细长竖幅，主体沿纵向排布，顶部留出穿绳孔位置，上下留边距。' },
  frame: { name: '实木装裱画框', composition: 'portrait', rule: '竖幅完整画面，四周留出装裱边距，主体不贴边。' },
  magnet: { name: '国风冰箱贴', composition: 'square', rule: '小尺寸也能识别的单体主体，轮廓简洁饱满，背景简单。' },
  postcard: { name: '江南明信片', composition: 'landscape', rule: '横幅完整画面，四周留安全边距，可在一侧留出题字空间。' },
  phonecase: { name: '文创手机壳', composition: 'tall', rule: '竖幅，左上角留出摄像头区域不放关键元素，主体位于中下部。' },
  badge: { name: '釉面金属徽章', composition: 'square', rule: '居中的圆形或单体图案，纯色底，线条简洁、色块分明，适合金属描边与填釉。' },
  scarf: { name: '苏韵方丝巾', composition: 'square', rule: '方形构图，四方连续或中心对称纹样，可设四边边框，图案铺满且可无缝衔接。' },
  giftbox: { name: '伴手礼包装盒', composition: 'landscape', rule: '主视觉居中，四周留出包装折边与标识区域，背景肌理统一。' },
}

export function carrierInstruction(carrier) {
  const layout = carrierLayouts[carrier]
  if (!layout) return ''
  return `作品将用于${layout.name}：${layout.rule}用户没有指定比例时选用 ${layout.composition} 构图；用户明确给出比例或有参考图尺寸时以其为准。`
}
