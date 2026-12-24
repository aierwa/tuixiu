import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Plus, ReceiptText } from 'lucide-react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { useBudget } from '../contexts/BudgetContext';
import { getCurrentDate } from '../utils/dateUtils';
import { supabase } from '../lib/supabase';
import { ExpenseRow, Money, Sheet } from './Interface';

export default function CalendarView({ onAdd }: { onAdd: (date: string) => void }) {
  const { state, dispatch } = useBudget();
  const [selected, setSelected] = useState('');
  const [month, setMonth] = useState(new Date());
  const today = getCurrentDate();
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const totals = new Map<string, number>();
  for (const item of state.expenses) totals.set(item.date, (totals.get(item.date) ?? 0) + item.amount);
  const records = state.expenses.filter(item => item.date === selected);

  const remove = async (id: string) => {
    if (!state.ledger || !window.confirm('确定删除这笔支出吗？')) return;
    const { error } = await supabase.from('expenses').delete().eq('id', id).eq('ledger_id', state.ledger.id);
    if (error) return alert('删除支出失败，请重试');
    dispatch({ type: 'DELETE_EXPENSE', payload: id });
  };

  return (
    <>
      <section className="panel calendar">
        <div className="row">
          <h2>{format(month, 'yyyy 年 M 月')}</h2>
          <div className="actions">
            {!isSameMonth(month, new Date()) && <button className="link" onClick={() => setMonth(new Date())}>本月</button>}
            <button className="icon" aria-label="上个月" onClick={() => setMonth(addMonths(month, -1))}><ArrowLeft /></button>
            <button className="icon" aria-label="下个月" onClick={() => setMonth(addMonths(month, 1))}><ArrowRight /></button>
          </div>
        </div>
        <div className="week">{[...'日一二三四五六'].map(day => <span key={day}>{day}</span>)}</div>
        <div className="dates">
          {days.map(day => {
            const key = format(day, 'yyyy-MM-dd');
            const value = totals.get(key) ?? 0;
            const inMonth = isSameMonth(month, day);
            return <button key={key} disabled={!inMonth} aria-label={`${key} 支出 ${value.toFixed(2)} 元`}
              className={key === today ? 'today' : ''} onClick={() => setSelected(key)}>
              {day.getDate()}
              <small>{inMonth && value > 0 && <Money value={value} rounded />}</small>
            </button>;
          })}
        </div>
        <button className="today-total row" onClick={() => setSelected(today)}>
          <span><ReceiptText size={17} />今日支出</span><Money value={totals.get(today) ?? 0} /><ChevronRight size={16} />
        </button>
      </section>

      {selected && <Sheet title={format(parseISO(selected), 'M 月 d 日支出')} onClose={() => setSelected('')}>
        <div className="row subtle">共 {records.length} 笔<Money value={totals.get(selected) ?? 0} /></div>
        {records.length === 0 && <p className="empty">这天还没有支出</p>}
        {records.map(item => <ExpenseRow key={item.id} item={item} tags={state.tags} onDelete={() => remove(item.id)} />)}
        <button className="primary mt-4" onClick={() => { onAdd(selected); setSelected(''); }}>
          <Plus size={18} />{today === selected ? '记一笔' : `记在 ${format(parseISO(selected), 'M 月 d 日')}`}
        </button>
      </Sheet>}
    </>
  );
}
