/**
 * 小物件图形库：8 种形状 × 6 种颜色 = 48 个编号物件
 * 渲染方式：SVG 编码为 data URI 交给 <Image />（与 lucide-react-taro 同思路，双端可用）
 */

export type ObjectShape =
  | 'tall' // 高瘦人形
  | 'short' // 矮胖人形
  | 'drop' // 水滴形
  | 'round' // 圆胖形
  | 'block' // 方块
  | 'spike' // 尖头
  | 'snow' // 雪人
  | 'hat' // 戴帽造型

export type ObjectColorKey = 'red' | 'blue' | 'green' | 'cream' | 'yellow' | 'gray'

export interface ObjectColorDef {
  key: ObjectColorKey
  hex: string
  dark: string
  name: string
}

export const OBJECT_SHAPES: ObjectShape[] = ['tall', 'short', 'drop', 'round', 'block', 'spike', 'snow', 'hat']

export const SHAPE_NAMES: Record<ObjectShape, string> = {
  tall: '高瘦人形',
  short: '矮胖人形',
  drop: '水滴形',
  round: '圆胖形',
  block: '方块',
  spike: '尖头',
  snow: '雪人',
  hat: '戴帽造型',
}

export const OBJECT_COLORS: ObjectColorDef[] = [
  { key: 'red', hex: '#E0634F', dark: '#B84A39', name: '红' },
  { key: 'blue', hex: '#4E7BD9', dark: '#3A5FA8', name: '蓝' },
  { key: 'green', hex: '#5E9B62', dark: '#47784B', name: '绿' },
  { key: 'cream', hex: '#E4CDA8', dark: '#C9A97A', name: '米' },
  { key: 'yellow', hex: '#E5C84B', dark: '#BFA333', name: '黄' },
  { key: 'gray', hex: '#9AA0A8', dark: '#767C84', name: '灰' },
]

export interface ObjectCatalogItem {
  /** 编号，如 A1 / B3 */
  id: string
  shape: ObjectShape
  colorKey: ObjectColorKey
}

/** 48 个编号物件：形状（A-H）× 颜色（1-6，红蓝绿米黄灰） */
export const OBJECT_CATALOG: ObjectCatalogItem[] = (() => {
  const list: ObjectCatalogItem[] = []
  OBJECT_SHAPES.forEach((shape, si) => {
    const letter = String.fromCharCode(65 + si) // A..H
    OBJECT_COLORS.forEach((c, ci) => {
      list.push({ id: `${letter}${ci + 1}`, shape, colorKey: c.key })
    })
  })
  return list
})()

/** 小物件默认角色标签（可切换 / 可自填） */
export const ROLE_OPTIONS: string[] = ['我', '爸爸', '妈妈', '孩子', '爷爷', '奶奶', '老师', '同学', '朋友', '另一半']

/** 颜色明暗计算：amt>0 提亮，amt<0 压暗 */
function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `#${[f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** 每种形状的基础图形：径向/线性渐变塑造立体感，落地阴影贴地 */
function shapeBody(shape: ObjectShape, c: string, d: string): string {
  const light = shade(c, 0.38);
  const hi = shade(c, 0.62);
  const dark = shade(d, -0.25);
  const shadow = `<ellipse cx="60" cy="127" rx="29" ry="6.5" fill="rgba(30,18,6,0.30)"/>`;
  const defs = `<defs>
    <linearGradient id="xw-body" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${light}"/>
      <stop offset="0.46" stop-color="${c}"/>
      <stop offset="1" stop-color="${dark}"/>
    </linearGradient>
    <radialGradient id="xw-ball" cx="0.34" cy="0.26" r="0.78">
      <stop offset="0" stop-color="${hi}"/>
      <stop offset="0.5" stop-color="${c}"/>
      <stop offset="1" stop-color="${dark}"/>
    </radialGradient>
    <linearGradient id="xw-top" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${light}"/>
      <stop offset="1" stop-color="${c}"/>
    </linearGradient>
  </defs>`;
  switch (shape) {
    case 'tall':
      return `${defs}${shadow}
        <path d="M38 58 Q38 46 60 46 Q82 46 82 58 L82 116 Q82 128 60 128 Q38 128 38 116 Z" fill="url(#xw-body)"/>
        <ellipse cx="46" cy="78" rx="3" ry="15" fill="${hi}" opacity="0.32"/>
        <circle cx="60" cy="32" r="20" fill="url(#xw-ball)"/>
        <ellipse cx="52" cy="24" rx="5" ry="3.6" fill="${hi}" opacity="0.5"/>
        <circle cx="60" cy="34" r="2.1" fill="${dark}" opacity="0.75"/>`;
    case 'short':
      return `${defs}${shadow}
        <ellipse cx="60" cy="96" rx="37" ry="32" fill="url(#xw-ball)"/>
        <ellipse cx="60" cy="36" rx="23" ry="22" fill="url(#xw-ball)"/>
        <ellipse cx="49" cy="28" rx="5" ry="3.4" fill="${hi}" opacity="0.5"/>
        <circle cx="60" cy="38" r="2.1" fill="${dark}" opacity="0.75"/>`;
    case 'drop':
      return `${defs}${shadow}
        <path d="M60 16 C45 44 30 60 30 82 A30 30 0 0 0 90 82 C90 60 75 44 60 16 Z" fill="url(#xw-body)"/>
        <ellipse cx="44" cy="76" rx="4" ry="15" fill="${hi}" opacity="0.3"/>`;
    case 'round':
      return `${defs}${shadow}
        <circle cx="60" cy="70" r="44" fill="url(#xw-ball)"/>
        <ellipse cx="44" cy="52" rx="10" ry="6" fill="${hi}" opacity="0.35"/>`;
    case 'block':
      return `${defs}${shadow}
        <path d="M29 40 L83 30 L99 44 L45 56 Z" fill="url(#xw-top)"/>
        <path d="M29 40 L45 56 L45 118 Q45 126 52 127 L92 120 L92 48 L99 44 Z" fill="url(#xw-body)"/>
        <path d="M29 40 L45 56 L45 118 Q45 126 52 127 L52 50 Z" fill="${light}" opacity="0.35"/>
        <circle cx="67" cy="64" r="2.1" fill="${dark}" opacity="0.7"/>`;
    case 'spike':
      return `${defs}${shadow}
        <path d="M60 14 L98 108 Q60 128 22 108 Z" fill="url(#xw-body)"/>
        <path d="M60 14 L60 118 Q44 122 26 112 Z" fill="${hi}" opacity="0.22"/>`;
    case 'snow':
      return `${defs}${shadow}
        <rect x="44" y="9" width="32" height="15" rx="6" fill="${dark}"/>
        <rect x="34" y="22" width="52" height="9" rx="4.5" fill="${dark}"/>
        <circle cx="60" cy="55" r="23" fill="url(#xw-ball)"/>
        <circle cx="60" cy="99" r="30" fill="url(#xw-ball)"/>
        <circle cx="60" cy="56" r="2" fill="${dark}" opacity="0.7"/>`;
    case 'hat':
      return `${defs}${shadow}
        <rect x="38" y="12" width="44" height="24" rx="8" fill="${dark}"/>
        <rect x="22" y="35" width="76" height="10" rx="5" fill="${dark}"/>
        <circle cx="60" cy="72" r="27" fill="url(#xw-ball)"/>
        <ellipse cx="60" cy="106" rx="27" ry="20" fill="url(#xw-body)"/>
        <circle cx="60" cy="74" r="2.1" fill="${dark}" opacity="0.7"/>`;
  }
}

/** 生成某编号物件的 SVG data URI */
export function objectDataUri(id: string): string {
  const item = OBJECT_CATALOG.find((i) => i.id === id)
  if (!item) return ''
  const color = OBJECT_COLORS.find((c) => c.key === item.colorKey) || OBJECT_COLORS[0]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130" width="120" height="130">${shapeBody(item.shape, color.hex, color.dark)}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** 台面小物件实例（序列化进历史 / 撤销栈） */
export interface StageObject {
  /** 实例 ID */
  id: string
  /** 物件目录编号（A1..H6） */
  catalogId: string
  /** 桌面坐标（百分比 0-100） */
  x: number
  y: number
  /** 俯仰角（正=前倾） */
  tilt: number
  /** 旋转角 */
  rotate: number
  /** 整体缩放 */
  scale: number
  /** 宽度（横向拉伸） */
  width: number
  /** 深度（纵向拉伸） */
  depth: number
  /** 角色标签（我 / 爸爸 / 妈妈 …） */
  role?: string
  /** 备注（它是什么：另一半 / 孩子成绩 / 长辈…） */
  note?: string
}