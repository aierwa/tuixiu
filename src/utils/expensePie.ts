const half = Math.PI;
const turn = 2 * half;
const outer = 178;
const inner = 78;
const depth = 23;

// 从正上方起顺时针排列。只压缩纵坐标，文字保持正立。
function point(radius: number, angle: number, y = 0) {
  return [radius * Math.sin(angle), -radius * Math.cos(angle) * 0.8 + y];
}

function arc(r: number, start: number, end: number, y = 0): string {
  // 整圆用两段弧，避免 SVG 在起点终点相同时省略弧线。
  if (Math.abs(end - start) > half) {
    const mid = (start + end) / 2;
    return arc(r, start, mid, y) + arc(r, mid, end, y);
  }
  return `A${r} ${r * 0.8} 0 0 ${end > start ? 1 : 0} ${point(r, end, y)}`;
}

function wall(r: number, start: number, end: number) {
  if (end <= start) return '';
  return `M${point(r, start)}${arc(r, start, end)}v${depth}${arc(r, end, start, depth)}Z`;
}

function edge(angle: number) {
  return `M${point(inner, angle)}L${point(outer, angle)}v${depth}L${point(inner, angle, depth)}Z`;
}

interface Wall {
  index: number;
  kind: 'inner' | 'outer' | 'cut';
  order: number;
  path: string;
}

export function layoutExpensePie(amounts: number[]) {
  const sum = amounts.reduce((total, value) => total + value, 0);
  const walls: Wall[] = [];
  if (!sum) return { slices: [], walls };
  let used = 0;
  const slices = amounts.map((value, index) => {
    const start = turn * (used / sum);
    used += value;
    const end = turn * (used / sum);
    const mid = (start + end) / 2;
    // 极小扇区也保留实际比例，间隙不能吃掉整块。
    const gap = amounts.length === 1 ? 0 : Math.min(0.013, (end - start) * 0.06);
    const a = start + gap, b = end - gap;
    const face = `M${point(outer, a)}${arc(outer, a, b)}L${point(inner, b)}${arc(inner, b, a)}Z`;

    // 切面在前半圈遮住内壁，在后半圈被内壁遮住。最前方的外壁最后绘制。
    const back = wall(inner, a, Math.min(b, half / 2)) + wall(inner, Math.max(a, half * 1.5), b);
    const front = wall(outer, Math.max(a, half / 2), Math.min(b, half * 1.5));
    if (back) walls.push({ index, kind: 'inner', order: 0, path: back });
    if (front) walls.push({ index, kind: 'outer', order: 1, path: front });
    const cut = a > half ? a : b < half ? b : null;
    if (cut !== null) walls.push({ index, kind: 'cut', order: -Math.cos(cut), path: edge(cut) });

    // 最大项略微外移。并列或接近整圆时保持同心。
    const share = value / sum;
    const offset = index === 0 && value > amounts[1] && share < 0.8 ? point(6, mid) : [0, 0];
    const [x, y] = point(share < 0.1 ? 138 : 130, mid);
    return { face, x, y, offset, start, end };
  });
  walls.sort((a, b) => a.order - b.order);
  return { slices, walls };
}
