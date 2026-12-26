import { useState, type CSSProperties } from 'react';
import { endOfMonth, format, parseISO, subMonths } from 'date-fns';
import { ArrowUpRight, CalendarRange, ChevronRight, ReceiptText } from 'lucide-react';
import { useBudget } from '../contexts/BudgetContext';
import ExpenseDetails from './ExpenseDetails';
import { Money } from './Interface';
import { formatMonth, formatDate } from '../utils/dateUtils';

export default function ExpenseList() {
  const { state } = useBudget();
  const today = new Date();
  const month = formatMonth(today);
  const last = formatMonth(subMonths(today, 1));
  const ranges = [['本月', month, month], ['上月', last, last], ['今年', month.slice(0, 4) + '-01', month]];
  const [[start, end], setRange] = useState([month, month]);
  const [selection, setSelection] = useState<string | null>();
  const startDate = start + '-01';
  const endDate = formatDate(endOfMonth(parseISO(end + '-01')));
  const expenses = state.expenses.filter(e => e.date >= startDate && e.date <= endDate);

  // 总支出包括预算外，分类、占比与明细使用同一批记录。
  const groups = new Map<string, { amount: number; outside: number }>();
  let total = 0, outside = 0;
  for (const e of expenses) {
    const group = groups.get(e.tag) ?? { amount: 0, outside: 0 };
    group.amount += e.amount;
    total += e.amount;
    if (e.outside_budget) {
      group.outside += e.amount;
      outside += e.amount;
    }
    groups.set(e.tag, group);
  }
  const categories = [...groups].sort((a, b) => b[1].amount - a[1].amount).map(([tag, group]) => {
    const percent = total ? group.amount / total * 100 : 0;
    return {
      tag, ...group, color: state.tags.find(t => t.name === tag)?.color ?? '#bdcbd1', percent,
      share: percent > 0 && percent < 1 ? '<1%' : Math.round(percent) + '%'
    };
  });

  return (
    <section className="analysis">
      <div className="row page-title"><h1>支出统计</h1>
        <div className="switches">
          {ranges.map(([text, from, to]) => <button key={text} aria-pressed={start === from && end === to}
            onClick={() => setRange([from, to])}>{text}</button>)}
        </div>
      </div>
      <div className="analysis-grid">
        <div className="stack">
          <div className="period panel">
            <CalendarRange size={18} />
            <label>{format(parseISO(startDate), 'yyyy 年 M 月')}
              <input type="month" value={start} aria-label="起始月份" onChange={({ target: { value } }) => {
                if (value) setRange([value, value > end ? value : end]);
              }} />
            </label>
            <span>至</span>
            <label>{format(parseISO(endDate), 'yyyy 年 M 月')}
              <input type="month" value={end} aria-label="结束月份" onChange={({ target: { value } }) => {
                if (value) setRange([value < start ? value : start, value]);
              }} />
            </label>
          </div>
          <button className="summary" disabled={!expenses.length} onClick={() => setSelection(null)}>
            <span className="summary-meta">
              <span className="summary-label">总支出 · {expenses.length} 笔 <ArrowUpRight size={13} /></span>
              <span className="summary-info">{outside ? <>预算外 <Money value={outside} /></> : expenses.length ? '全部计入预算' : '暂无记录'}</span>
            </span>
            <Money value={total} />
          </button>
        </div>
        {expenses.length ? (
          <div className="expense-categories">
            {categories.map(c => (
              <button key={c.tag} style={{ '--tile': c.color, '--share': c.percent + '%' } as CSSProperties} onClick={() => setSelection(c.tag)}
                title={c.tag + (c.outside ? ' · 含预算外 ¥' + c.outside.toFixed(2) : '')}>
                <span className="category-label">{c.tag}</span>
                <span className="category-share">{c.share}</span>
                <Money value={c.amount} />
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <div className="panel empty"><ReceiptText />这段时间还没有支出</div>
        )}
      </div>
      {selection !== undefined && <ExpenseDetails category={selection} tags={state.tags}
        expenses={selection === null ? expenses : expenses.filter(item => item.tag === selection)}
        startDate={startDate} endDate={endDate} onClose={() => setSelection(undefined)} />}
    </section>
  );
}
