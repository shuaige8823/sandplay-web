/**
 * 小物件摆台 · 《学动序号图》零件库（静态数据）
 *
 * 青少年版：18 造型 × 3 色（草绿 / 砖红 / 湖蓝）= 54 件
 * 家庭版：36 件连续编号（红 9 / 蓝 7 / 原木 7 / 草绿 5 / 方块 4 / 黄 4）
 *
 * 模型全部按图读数；颜色只用指定色值。编号是唯一 id 依据，不再自造造型。
 */

export type SandplayVersion = 'teen' | 'family';

export type SandplayColor = 'green' | 'red' | 'blue' | 'wood' | 'yellow' | 'gray';

export type PieceKind =
  | 'stdCyl' // 圆头 + 圆柱/收腰柱身
  | 'stdCone' // 圆头 + 锥身
  | 'round' // 圆头 + 圆球身
  | 'cone' // 尖锥人（无独立头）
  | 'hatWide' // 宽檐帽 · 雪人塔式（头和身各一颗眼）
  | 'hatCap' // 圆帽
  | 'hatTop' // 高帽（球身）
  | 'snow' // 雪人塔
  | 'pointyHat' // 尖帽收腰
  | 'block' // 方块
  | 'ball'; // 小球

export const SANDPAY_COLORS: Record<
  SandplayColor,
  { hex: string; dark: string; light: string; name: string }
> = {
  green: { hex: '#7CB342', dark: '#54821F', light: '#A6D06E', name: '草绿' },
  red: { hex: '#C0392B', dark: '#8A2318', light: '#E07A6A', name: '砖红' },
  blue: { hex: '#2E7FA6', dark: '#1C5877', light: '#6BB4D3', name: '湖蓝' },
  wood: { hex: '#E3C79B', dark: '#B99D6E', light: '#F2DFBD', name: '原木' },
  yellow: { hex: '#E5C84B', dark: '#B39A2B', light: '#F4E38D', name: '黄' },
  gray: { hex: '#9AA0A8', dark: '#6F757C', light: '#C5CAD0', name: '灰' },
};

export const EYE_COLOR = '#1A1A1A';

export interface CatalogItem {
  /** 全局唯一 id，事件里只存它 */
  id: string;
  version: SandplayVersion;
  /** 图上编号：青少年 1–18（每色） / 家庭 1–36 */
  number: number;
  color: SandplayColor;
  kind: PieceKind;
  /** 图上造型名（仅展示/搜索用） */
  name: string;
  /** 视觉大小系数（相对基准造型） */
  size: number;
  /** 胖瘦系数（1 = 标准） */
  girth: number;
}

interface TeenShape {
  kind: PieceKind;
  name: string;
  size: number;
  girth?: number;
}

/** 青少年版 18 个造型（每种颜色各一套，编号相同）——照《学动序号图》 */
const TEEN_SHAPES: TeenShape[] = [
  { kind: 'stdCone', name: '小号锥身', size: 0.78 },
  { kind: 'stdCyl', name: '小号柱身', size: 0.78 },
  { kind: 'round', name: '圆球身', size: 0.86 },
  { kind: 'stdCone', name: '中号锥身', size: 0.92 },
  { kind: 'stdCyl', name: '中号柱身', size: 0.92, girth: 1.08 },
  { kind: 'stdCone', name: '高锥身', size: 1.08 },
  { kind: 'stdCyl', name: '高柱身', size: 1.08 },
  { kind: 'hatWide', name: '宽檐帽', size: 1.0 },
  { kind: 'stdCone', name: '中号锥身', size: 0.98 },
  { kind: 'stdCyl', name: '短柱身', size: 0.84 },
  { kind: 'cone', name: '尖锥人', size: 1.02 },
  { kind: 'hatCap', name: '圆帽', size: 0.96 },
  { kind: 'pointyHat', name: '尖帽收腰', size: 0.96 },
  { kind: 'stdCone', name: '高锥身', size: 1.16 },
  { kind: 'stdCyl', name: '高柱身', size: 1.16 },
  { kind: 'block', name: '小方块', size: 0.82 },
  { kind: 'block', name: '中方块', size: 1.0 },
  { kind: 'block', name: '大方块', size: 1.22 },
];

interface FamilyRow {
  number: number;
  color: SandplayColor;
  kind: PieceKind;
  name: string;
  size: number;
  girth?: number;
}

/** 家庭版 36 件——照《学动序号图》逐号录入 */
const FAMILY_ROWS: FamilyRow[] = [
  // 红 1–9
  { number: 1, color: 'red', kind: 'stdCyl', name: '高柱身', size: 1.12 },
  { number: 2, color: 'red', kind: 'stdCone', name: '高锥身', size: 1.12 },
  { number: 3, color: 'red', kind: 'stdCyl', name: '短柱身', size: 0.82 },
  { number: 4, color: 'red', kind: 'stdCone', name: '中号锥身', size: 0.95 },
  { number: 5, color: 'red', kind: 'pointyHat', name: '尖帽收腰', size: 0.98 },
  { number: 6, color: 'red', kind: 'cone', name: '尖锥人', size: 1.04 },
  { number: 7, color: 'red', kind: 'snow', name: '雪人塔', size: 1.0 },
  { number: 8, color: 'red', kind: 'hatWide', name: '宽檐帽', size: 1.0 },
  { number: 9, color: 'red', kind: 'ball', name: '小球', size: 0.62 },
  // 蓝 10–16
  { number: 10, color: 'blue', kind: 'stdCyl', name: '高柱身', size: 1.08 },
  { number: 11, color: 'blue', kind: 'stdCone', name: '高锥身', size: 1.08 },
  { number: 12, color: 'blue', kind: 'stdCyl', name: '短柱身', size: 0.82 },
  { number: 13, color: 'blue', kind: 'stdCone', name: '中号锥身', size: 0.95 },
  { number: 14, color: 'blue', kind: 'hatCap', name: '圆帽', size: 0.98 },
  { number: 15, color: 'blue', kind: 'cone', name: '尖锥人', size: 1.02 },
  { number: 16, color: 'blue', kind: 'hatTop', name: '高帽', size: 1.0 },
  // 原木 17–23 —— 从高到矮连续身高梯度
  { number: 17, color: 'wood', kind: 'stdCyl', name: '原木 · 最高', size: 1.32 },
  { number: 18, color: 'wood', kind: 'stdCone', name: '原木 · 次高', size: 1.2 },
  { number: 19, color: 'wood', kind: 'stdCyl', name: '原木 · 第三', size: 1.08 },
  { number: 20, color: 'wood', kind: 'stdCone', name: '原木 · 第四', size: 0.98 },
  { number: 21, color: 'wood', kind: 'stdCyl', name: '原木 · 第五', size: 0.9 },
  { number: 22, color: 'wood', kind: 'stdCyl', name: '原木 · 第六', size: 0.8 },
  { number: 23, color: 'wood', kind: 'stdCyl', name: '原木 · 最矮', size: 0.7 },
  // 草绿 24–28
  { number: 24, color: 'green', kind: 'stdCyl', name: '高柱身', size: 1.08 },
  { number: 25, color: 'green', kind: 'stdCone', name: '高锥身', size: 1.08 },
  { number: 26, color: 'green', kind: 'stdCyl', name: '短柱身', size: 0.82 },
  { number: 27, color: 'green', kind: 'stdCone', name: '中号锥身', size: 0.95 },
  { number: 28, color: 'green', kind: 'hatTop', name: '高帽', size: 0.98 },
  // 方块 29–32（红大 / 灰大 / 灰小 / 红小）
  { number: 29, color: 'red', kind: 'block', name: '红 · 大方块', size: 1.3 },
  { number: 30, color: 'gray', kind: 'block', name: '灰 · 大方块', size: 1.25 },
  { number: 31, color: 'gray', kind: 'block', name: '灰 · 小方块', size: 0.86 },
  { number: 32, color: 'red', kind: 'block', name: '红 · 小方块', size: 0.86 },
  // 黄 33–36
  { number: 33, color: 'yellow', kind: 'stdCyl', name: '高柱身', size: 1.08 },
  { number: 34, color: 'yellow', kind: 'stdCone', name: '高锥身', size: 1.08 },
  { number: 35, color: 'yellow', kind: 'stdCyl', name: '短柱身', size: 0.82 },
  { number: 36, color: 'yellow', kind: 'stdCone', name: '中号锥身', size: 0.95 },
];

const TEEN_COLORS: SandplayColor[] = ['green', 'red', 'blue'];

function buildTeen(): CatalogItem[] {
  const out: CatalogItem[] = [];
  TEEN_COLORS.forEach((color) => {
    TEEN_SHAPES.forEach((s, i) => {
      const number = i + 1;
      out.push({
        id: `teen:${String(number).padStart(2, '0')}:${color}`,
        version: 'teen',
        number,
        color,
        kind: s.kind,
        name: s.name,
        size: s.size,
        girth: s.girth ?? 1,
      });
    });
  });
  return out;
}

function buildFamily(): CatalogItem[] {
  return FAMILY_ROWS.map((r) => ({
    id: `family:${String(r.number).padStart(2, '0')}`,
    version: 'family' as const,
    number: r.number,
    color: r.color,
    kind: r.kind,
    name: r.name,
    size: r.size,
    girth: r.girth ?? 1,
  }));
}

export const SANDPAY_CATALOG: CatalogItem[] = [...buildTeen(), ...buildFamily()];

export function getCatalog(version: SandplayVersion): CatalogItem[] {
  return SANDPAY_CATALOG.filter((c) => c.version === version);
}

export function getCatalogItem(id: string): CatalogItem | undefined {
  return SANDPAY_CATALOG.find((c) => c.id === id);
}

export const VERSION_META: Record<
  SandplayVersion,
  { name: string; count: number; desc: string }
> = {
  teen: { name: '青少年版', count: 54, desc: '18 造型 × 3 色（草绿 / 砖红 / 湖蓝）' },
  family: { name: '家庭版', count: 36, desc: '36 件连续编号 · 原木 7 件为身高梯度' },
};
