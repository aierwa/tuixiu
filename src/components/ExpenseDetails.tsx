import { useMemo, useState } from 'react';
import { eachDayOfInterval, format, parseISO } from 'date-fns';
import type { Expense, Tag } from '../types';

import { ChevronLeft, ListOrdered } from 'lucide-react';
import DayRecords from './DayRecords';
import { ExpenseRow, Money, Sheet } from './Interface';

interface Props {
  category: string | null;
  tags: Tag[];
  expenses: Expense[];
  startDate: string;
  endDate: string;
  onClose: () => void;
}

const pageSize = 10;

export default function ExpenseDetails({ category, tags, expenses, startDate, endDate, onClose }: Props) {
  const [view, setView] = useState<'chart' | 'ranking' | 'day'>('chart');
  const [limit, setLimit] = useState(pageSize);
  const [selected, setSelected] = useState<number>();

  // 图表补齐没有消费的日期，排名则保留每笔原始记录。
  const { days, total, outside, peak, ranked } = useMemo(() => {
    const amounts = new Map<string, number>();
    let total = 0, outside = 0;
    for (const item of expenses) {
      amounts.set(item.date, (amounts.get(item.date) ?? 0) + item.amount);
      total += item.amount;
      if (item.outside_budget) outside += item.amount;
    }
    const days = eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map(day => {
      const date = format(day, 'yyyy-MM-dd');
      return { date, amount: amounts.get(date) ?? 0 };
    });
    const peak = days.reduce((best, day, i) => day.amount > days[best].amount ? i : best, 0);
    const ranked = [...expenses].sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
    return { days, total, outside, peak, ranked };
  }, [expenses, startDate, endDate]);

  const active = selected ?? peak;
  const max = days[peak].amount;
  const day = days[active];
  const records = view === 'day' ? ranked.filter(item => item.date === day.date) : ranked;
  const title = category ?? '总支出';
  const subtitle = view === 'day' ? day.date : '大头';

  return (
    <Sheet title={view === 'chart' ? title : title + ' · ' + subtitle} onClose={onClose}
      back={view !== 'chart' && <button className="icon" aria-label="返回" onClick={() => {
        setLimit(pageSize);
        setView('chart');
      }}><ChevronLeft /></button>}>
        {view === 'chart' ? (
          <>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-3xl font-bold tracking-tight"><Money value={total} /></span>
              {outside > 0 && <span className="subtle">含预算外 <Money value={outside} /></span>}
            </div>
            <div className="text-sm text-slate-500 mt-1 mb-5">{startDate} 至 {endDate} · {expenses.length} 笔</div>
            <div className="bg-[#eef6f1] rounded-2xl p-4">
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center">
                  <button type="button" aria-label={`查看 ${day.date} 的支出明细`} onClick={() => setView('day')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-3 py-2 font-medium text-teal-800 shadow-sm active:bg-teal-100">
                    {day.date.slice(5).replace('-', '/')} <span aria-hidden="true">›</span>
                  </button>
                  {active === peak && <span className="ml-2 text-orange-700">单日最高</span>}
                </span>
                <strong><Money value={day.amount} /></strong>
              </div>
              <div className="relative h-32 mt-4 border-b border-teal-200">
                <svg aria-hidden="true" className="w-full h-full" viewBox={`0 0 ${days.length} 100`} preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="pulse" x1="0" y1="1" x2="0" y2="0">
                      <stop stopColor="#98d7bf" /><stop offset="1" stopColor="#156b60" />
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
                  aria-label="查看每日支出" aria-valuetext={day.date + ' ¥' + day.amount.toFixed(2)}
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
              <div><p className="text-xs text-slate-500 mb-1">日均支出</p><strong><Money value={total / days.length} /></strong></div>
              <div className="pl-5"><p className="text-xs text-slate-500 mb-1">单笔最高</p><strong><Money value={ranked[0].amount} /></strong></div>
            </div>
            <button className="primary" onClick={() => setView('ranking')}><ListOrdered size={18} />看看大头</button>
          </>
        ) : (
          <>
            {records.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">当天暂无支出记录</p>
            ) : (
              <div className="flex justify-between text-sm text-slate-500 pb-2">
                <span>共 {records.length} 笔{view === 'day' && <> · <Money value={day.amount} /></>}</span>
                金额从高到低 ↓
              </div>
            )}
            {view === 'day' ? (
              <DayRecords records={records.slice(0, limit)} ranked />
            ) : (
              records.slice(0, limit).map((item, i) => <ExpenseRow key={item.id} item={item} tags={tags} rank={i + 1} />)
            )}
            {limit < records.length && <button className="secondary w-full mt-3" onClick={() => setLimit(limit + pageSize)}>加载更多</button>}
          </>
        )}
    </Sheet>
  );
}
