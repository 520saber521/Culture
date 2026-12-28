// Layout rules for the cultural products previewed in MockupPreviewModal.vue.
export const carrierLayouts = {
  fan: { name: '江南折扇', composition: 'wide', rule: '16:9 横向宽幅，主体集中在中上部的扇形弧带内，下方中央收拢处留白，避免关键元素落在两下角。' },
  tote: { name: '棉麻托特包', composition: 'square', rule: '1:1 方形构图，居中独立图案，四周留出充足空白，纯色或浅色素底，轮廓清晰便于印制，不铺满全画面。' },
  bookmark: { name: '宣纸书签', composition: 'tall', rule: '9:16 细长竖幅，主体沿纵向排布，顶部留出穿绳孔安全空白，上下留边距。' },
  frame: { name: '实木装裱画框', composition: 'landscape', rule: '4:3 横幅完整画面，四周留出干净边距，主体不贴边，不自行绘制外画框。' },
  magnet: { name: '国风冰箱贴', composition: 'landscape', rule: '4:3 横幅紧凑构图，小尺寸也能清晰识别的单体主体，轮廓简洁饱满，背景干净，不自行绘制外框。' },
  postcard: { name: '江南明信片', composition: 'landscape', rule: '4:3 横幅完整风景或风物画面，四周留出安全边距，画面不自行添加邮票、边框或多余文字。' },
  phonecase: { name: '文创手机壳', composition: 'tall', rule: '9:16 竖幅构图，左上角留出摄像头安全区域不放关键元素，主体位于中下部。' },
  badge: { name: '釉面金属徽章', composition: 'square', rule: '1:1 方形构图，居中的圆形或单体图案，纯色底，线条简洁、色块分明，适合金属描边与填釉。' },
  scarf: { name: '苏韵方丝巾', composition: 'square', rule: '1:1 方形构图，四方连续或中心对称纹样，图案铺满且可无缝衔接，画面不添加文字或印章。' },
  giftbox: { name: '伴手礼包装盒', composition: 'landscape', rule: '4:3 横幅构图，主视觉居中完整，四周留出干净素色留白边距，不自行绘制文字、印章或外框线。' },
}

export function carrierInstruction(carrier) {
  const layout = carrierLayouts[carrier]
  if (!layout) return ''
  return `作品将用于${layout.name}：${layout.rule}用户没有指定比例时必须选用 ${layout.composition} 构图；用户明确给出比例或有参考图尺寸时以其为准。`
}
