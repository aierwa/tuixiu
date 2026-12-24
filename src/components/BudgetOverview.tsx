import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useBudget } from '../contexts/BudgetContext';
import { getDaysRemainingInMonth } from '../utils/dateUtils';
import { calculateDailyRemaining, calculateEffectiveBudget } from '../utils/budgetUtils';
import { Money, Sheet } from './Interface';

export default function BudgetOverview() {
  const { state: { budget }, dispatch } = useBudget();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const days = getDaysRemainingInMonth();
  const total = calculateEffectiveBudget(budget);
  const used = total > 0 ? budget.spent / total * 100 : budget.remaining < 0 ? 100 : 0;
  const over = budget.remaining < 0;
  const status = over ? '已超支' : used > 80 ? '预算紧张' : used > 50 ? '预算过半' : '预算充足';

  return (
    <>
      <button className="panel budget" onClick={() => {
        setAmount(String(budget.monthlyAmount));
        setEditing(true);
      }}>
        <span className="vista">
          <span className="budget-title">{new Date().getMonth() + 1} 月剩余预算 <ChevronRight size={16} /></span>
          <span className={`balance ${Math.abs(budget.remaining) >= 10000 ? 'long' : ''} ${over ? 'negative' : ''}`}><Money value={budget.remaining} /></span>
        </span>
        <span className="budget-stats">
          <span className="stats">
            <span>总预算<Money value={total} rounded /></span>
            <span>已支出<Money value={budget.spent} rounded /></span>
            <span>剩余日均<Money value={calculateDailyRemaining(budget.remaining, days)} rounded /></span>
          </span>
          <span className="track"><span style={{ width: Math.min(100, used) + '%', background: over ? '#d75338' : used > 80 ? '#ee9557' : undefined }} /></span>
          <span className="row subtle"><span>已用 {used.toFixed(1)}%</span><span className={over ? 'negative' : ''}>{status} · 还剩 {days} 天</span></span>
        </span>
      </button>
      {editing && <Sheet title="预算详情" onClose={() => setEditing(false)}>
        <form className="stack" onSubmit={event => {
          event.preventDefault();
          dispatch({ type: 'SET_BUDGET', payload: {
            monthlyAmount: Number(amount), lastMonthBalance: budget.lastMonthBalance, historicalBalance: budget.historicalBalance
          } });
          setEditing(false);
        }}>
          <label className="field">本月基础预算
            <input type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} />
          </label>
          <div className="info">
            <div className="row">上月结余<Money value={budget.lastMonthBalance} /></div>
            <div className="row">历史结余<Money value={budget.historicalBalance} /></div>
            <div className="row">调整后总预算<Money value={calculateEffectiveBudget({ ...budget, monthlyAmount: Number(amount) })} /></div>
          </div>
          <p className="subtle">历史结余为负时会扣减本月预算，盈余不计入本月预算。</p>
          <button className="primary">保存预算</button>
        </form>
      </Sheet>}
    </>
  );
}
