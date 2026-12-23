import { useEffect, useMemo, useRef, useState } from 'react';
import { eachDayOfInterval, format, parseISO } from 'date-fns';
import type { Expense, Tag } from '../types';

interface Props {
  category: string | null;
  tags: Tag[];
  expenses: Expense[];
  startDate: string;
  endDate: string;
  onClose: () => void;
}

const formatAmount = (value: number) => value.toLocaleString('zh-CN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const money = (value: number) => (
  <><span className="expense-currency">¥</span>{formatAmount(value)}</>
);
const pageSize = 10;

export default function ExpenseDetails({ category, tags, expenses, startDate, endDate, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<'chart' | 'ranking' | 'day'>('chart');
  const [limit, setLimit] = useState(pageSize);
  const [selected, setSelected] = useState<number>();

  useEffect(() => {
    const sheet = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.showModal();
    return () => {
      sheet.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  // 图表补齐没有消费的日期，排名则保留每笔原始记录。
  const { days, total, peak, ranked } = useMemo(() => {
    const amounts = new Map<string, number>();
    let total = 0;
    for (const item of expenses) {
      amounts.set(item.date, (amounts.get(item.date) ?? 0) + item.amount);
      total += item.amount;
    }
    const days = eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map(day => {
      const date = format(day, 'yyyy-MM-dd');
      return { date, amount: amounts.get(date) ?? 0 };
    });
    const peak = days.reduce((best, day, i) => day.amount > days[best].amount ? i : best, 0);
    const ranked = [...expenses].sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
    return { days, total, peak, ranked };
  }, [expenses, startDate, endDate]);

  const active = selected ?? peak;
  const max = days[peak].amount;
  const day = days[active];
  const records = view === 'day' ? ranked.filter(item => item.date === day.date) : ranked;
  const title = category ?? '总支出';
  const subtitle = view === 'day' ? day.date : '大头';

  return (
    <dialog ref={dialog} aria-label={title + '明细'} onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto my-0 w-full max-w-md max-h-[90dvh] rounded-t-3xl p-0 text-slate-900 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm">
      <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] tabular-nums">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-white py-4">
          {view !== 'chart' && <button className="text-sm text-blue-600 py-2 pr-2 shrink-0" onClick={() => {
            dialog.current!.scrollTop = 0;
            setLimit(pageSize);
            setView('chart');
          }}>‹ 返回</button>}
          <h2 className="flex-1 truncate font-semibold text-lg">{title}{view !== 'chart' && ' · ' + subtitle}</h2>
          <button aria-label="关闭" onClick={onClose} className="rounded-full w-9 h-9 bg-slate-100 text-slate-500 text-xl">×</button>
        </header>
        {view === 'chart' ? (
          <>
            <div className="text-3xl font-bold tracking-tight">{money(total)}</div>
            <div className="text-sm text-slate-500 mt-1 mb-5">{startDate} 至 {endDate} · {expenses.length} 笔</div>
            <div className="bg-gradient-to-br from-indigo-50 via-blue-50 to-sky-50 rounded-2xl p-4">
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center">
                  <button type="button" aria-label={`查看 ${day.date} 的支出明细`} onClick={() => setView('day')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-3 py-2 font-medium text-blue-700 shadow-sm active:bg-blue-100">
                    {day.date.slice(5).replace('-', '/')} <span aria-hidden="true">›</span>
                  </button>
                  {active === peak && <span className="ml-2 text-orange-700">单日最高</span>}
                </span>
                <strong>{money(day.amount)}</strong>
              </div>
              <div className="relative h-32 mt-4 border-b border-blue-200">
                <svg aria-hidden="true" className="w-full h-full" viewBox={`0 0 ${days.length} 100`} preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="pulse" x1="0" y1="1" x2="0" y2="0">
                      <stop stopColor="#7dd3fc" /><stop offset="1" stopColor="#4f46e5" />
                    </linearGradient>
                  </defs>
                  {days.map(({ date, amount }, i) => {
                    if (!amount) return null;
                    const height = Math.max(2, 100 * amount / max);
                    const gap = days.length > 120 ? 0 : 0.1;
                    return <rect key={date} x={i + gap} y={100 - height} width={1 - gap * 2} height={height}
                      rx={gap * 2} ry="2" fill={i === active ? '#f97316' : 'url(#pulse)'} />;
                  })}
                </svg>
                <div className="absolute inset-y-0 border-l border-dashed border-orange-400" style={{ left: (active + 0.5) / days.length * 100 + '%' }} />
                <input type="range" min="0" max={days.length - 1} value={active}
                  aria-label="查看每日支出" aria-valuetext={day.date + ' ¥' + formatAmount(day.amount)}
                  onChange={e => setSelected(Number(e.target.value))}
                  className="absolute -inset-x-1.5 inset-y-0 w-[calc(100%+12px)] h-full cursor-ew-resize opacity-0" />
              </div>
              <div className="flex justify-between text-xs text-slate-500 mt-2">
                <span>{startDate.slice(5).replace('-', '/')}</span>
                <span>滑动查看每日支出</span>
                <span>{endDate.slice(5).replace('-', '/')}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 divide-x my-6">
              <div><p className="text-xs text-slate-500 mb-1">日均支出</p><strong>{money(total / days.length)}</strong></div>
              <div className="pl-5"><p className="text-xs text-slate-500 mb-1">单笔最高</p><strong>{money(ranked[0].amount)}</strong></div>
            </div>
            <button className="w-full rounded-2xl py-3.5 text-white font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 active:opacity-80" onClick={() => setView('ranking')}>看看大头 →</button>
          </>
        ) : (
          <>
            {records.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">当天暂无支出记录</p>
            ) : (
              <div className="flex justify-between text-sm text-slate-500 pb-2">
                <span>共 {records.length} 笔{view === 'day' && <> · {money(day.amount)}</>}</span>
                金额从高到低 ↓
              </div>
            )}
            <ol className="divide-y divide-slate-100">
              {records.slice(0, limit).map((item, i) => (
                <li key={item.id} className="flex items-start gap-3 py-4">
                  <span className={`w-6 rounded-lg text-center text-sm leading-6 font-semibold ${i < 3 ? 'bg-orange-100 text-orange-700' : 'text-slate-400'}`}>{i + 1}</span>
                  <div className="flex-1 min-w-0 break-words">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md px-2 py-0.5 text-sm font-normal"
                        style={{ backgroundColor: `color-mix(in srgb, ${tags.find(tag => tag.name === item.tag)?.color ?? '#94a3b8'} 25%, white)` }}>
                        {item.tag}
                      </span>
                      <span className="shrink-0 font-semibold">{money(item.amount)}</span>
                    </div>
                    <p className="text-xs leading-5 text-slate-500 mt-1">
                      {item.date} · {item.bookkeeper_name || '未指定'}{item.outside_budget && ' · 预算外'}
                      {item.description?.trim() && <span className="text-slate-700"> · {item.description.trim()}</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            {limit < records.length && <button className="w-full py-3 rounded-xl bg-blue-50 text-blue-700 text-sm" onClick={() => setLimit(limit + pageSize)}>加载更多</button>}
          </>
        )}
      </div>
    </dialog>
  );
}
