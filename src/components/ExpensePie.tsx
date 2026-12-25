import type { CSSProperties } from 'react';
import { layoutExpensePie } from '../utils/expensePie';

interface Category {
  tag: string;
  color: string;
  amount: number;
  percent: number;
}

export default function ExpensePie({ categories }: { categories: Category[] }) {
  const { slices, walls } = layoutExpensePie(categories.map(c => c.amount));

  // 图上优先展示金额，完整标签、精确金额及明细入口均在图例中。
  return (
    <svg className="expense-pie" viewBox="-190 -158 380 338" aria-hidden="true">
      <defs>
        <linearGradient id="pie-shade" gradientUnits="userSpaceOnUse" x1="-178" x2="178">
          <stop stopColor="#221b30" stopOpacity=".3" />
          <stop offset=".18" stopColor="white" stopOpacity=".22" />
          <stop offset=".44" stopColor="white" stopOpacity=".04" />
          <stop offset=".82" stopColor="#141938" stopOpacity=".35" />
          <stop offset="1" stopColor="#101b31" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id="pie-light" x1=".1" y1="0" x2=".8" y2=".97">
          <stop stopColor="white" stopOpacity=".2" />
          <stop offset=".55" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="#481d31" stopOpacity=".135" />
        </linearGradient>
        <linearGradient id="pie-rim" x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="white" stopOpacity=".8" />
          <stop offset=".65" stopColor="white" stopOpacity=".22" />
          <stop offset="1" stopColor="#fdf6e0" stopOpacity=".52" />
        </linearGradient>
        <radialGradient id="pie-inset" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="113" gradientTransform="scale(1 .8)">
          <stop offset=".68" stopColor="#271b26" stopOpacity=".115" />
          <stop offset="1" stopColor="#271b26" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse rx="95" ry="76" cy="3" fill="#1b2534" opacity=".32" />
      {walls.map(({ index, kind, path }) => (
        <g key={index + kind} transform={`translate(${slices[index].offset})`} style={{ '--tile': categories[index].color } as CSSProperties}>
          <path className="pie-side" d={path} />
          {kind === 'cut' ? <path d={path} fill="#15142e" fillOpacity=".28" /> : <path d={path} fill="url(#pie-shade)" />}
        </g>
      ))}
      {slices.map(({ face, x, y, offset }, i) => {
        const c = categories[i];
        const name = c.tag.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');
        const amount = c.amount.toLocaleString('zh-CN', { maximumFractionDigits: c.amount < 1 ? 2 : 0 });
        const wide = c.percent >= 18;
        const nameFits = name && c.percent >= 5.8 && name.length <= (c.percent >= 10 ? 4 : c.percent >= 6.5 ? 3 : 2);
        // 同时排两行时留出弧边余量，单行可利用更宽的中线。极窄处沿半径排字。
        const units = amount.length * 0.6 + 0.5;
        const showName = nameFits && c.percent * 5.2 >= units * 11;
        const width = Math.min(wide ? 72 : 60, c.percent * (showName ? 5.2 : 6.25));
        const size = Math.min(wide ? 20 : c.percent >= 12 ? 17 : 14.5, width / units);
        const rotate = size < 11 && c.percent >= 2.4;
        const angle = Math.atan(y / x) * 180 / Math.PI;
        return (
          <g key={c.tag} transform={`translate(${offset})`}
            style={{ '--tile': c.color } as CSSProperties} textAnchor="middle">
            <path className="pie-face" d={face} />
            <path d={face} fill="url(#pie-inset)" />
            <path d={face} fill="url(#pie-light)" stroke="url(#pie-rim)" strokeWidth={slices.length === 1 ? 0 : 1.4} />
            {showName && !rotate && <text className="pie-name" x={x} y={y - (wide ? 5 : 3)}
              fontSize={wide ? 15 : c.percent < 7 ? 12 : 13}>{name}</text>}
            {(size >= 11 || rotate) && <text className="pie-amount" x={x}
              transform={rotate ? `rotate(${angle} ${x} ${y})` : undefined}
              y={rotate ? y + 4 : y + (showName ? size * 0.94 : size * 0.35)} fontSize={rotate ? 11 : size}>
              <tspan fontSize=".7em">¥</tspan>{amount}
            </text>}
          </g>
        );
      })}
    </svg>
  );
}
