import React, { useState, useEffect } from 'react';
import { useBudget } from '../contexts/BudgetContext';
import { supabase } from '../lib/supabase';
import type { Bookkeeper } from '../types';
import { calculateEffectiveBudget } from '../utils/budgetUtils';
import { setStoredBookkeeper } from '../utils/bookkeeperStorage';

import { Check, Pencil, Users, Wallet } from 'lucide-react';
import { Money } from './Interface';

const BudgetSetting: React.FC = () => {
  const { state, dispatch } = useBudget();
  const [budgetAmount, setBudgetAmount] = useState(state.budget.monthlyAmount.toString());
  const [isEditing, setIsEditing] = useState(false);
  const [bookkeepers, setBookkeepers] = useState<Bookkeeper[]>([]);
  const [bkSelectId, setBkSelectId] = useState(state.currentBookkeeper?.id || '');
  const [bkSaving, setBkSaving] = useState(false);

  useEffect(() => {
    setBudgetAmount(state.budget.monthlyAmount.toString());
  }, [state.budget.monthlyAmount]);

  useEffect(() => {
    setBkSelectId(state.currentBookkeeper?.id || '');
  }, [state.currentBookkeeper?.id]);

  useEffect(() => {
    if (!state.ledger?.id) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('bookkeepers')
        .select('id, ledger_id, name, created_at')
        .eq('ledger_id', state.ledger!.id)
        .order('name', { ascending: true });
      if (!cancelled && !error && data) {
        setBookkeepers(data as Bookkeeper[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.ledger?.id]);

  const handleSaveBookkeeper = () => {
    if (!state.ledger) return;
    const bk = bookkeepers.find((b) => b.id === bkSelectId);
    if (!bk) {
      alert('请选择记账人');
      return;
    }
    setBkSaving(true);
    try {
      setStoredBookkeeper(state.ledger.id, { id: bk.id, name: bk.name });
      dispatch({ type: 'SET_BOOKKEEPER', payload: { id: bk.id, name: bk.name } });
    } finally {
      setBkSaving(false);
    }
  };

  const handleSave = async () => {
    const amount = parseFloat(budgetAmount);
    if (!isNaN(amount) && amount > 0 && state.ledger) {
      try {
        // 计算剩余预算和已支出金额
        const spent = state.budget.spent;
        const remaining = calculateEffectiveBudget({
          monthlyAmount: amount,
          historicalBalance: state.budget.historicalBalance
        }) - spent;

        // 检查是否已有预算记录
        const { data: existingBudget, error: fetchError } = await supabase
          .from('budgets')
          .select('id')
          .eq('ledger_id', state.ledger.id)
          .eq('current_month', state.budget.currentMonth)
          .single();

        if (fetchError && fetchError.code !== 'PGRST116') {
          throw fetchError;
        }

        if (existingBudget) {
          // 更新现有预算
          await supabase
            .from('budgets')
            .update({
              monthly_amount: amount,
              remaining,
              spent
            })
            .eq('id', existingBudget.id);
        } else {
          // 创建新预算
          await supabase
            .from('budgets')
            .insert({
              ledger_id: state.ledger.id,
              monthly_amount: amount,
              current_month: state.budget.currentMonth,
              remaining,
              spent,
              last_month_balance: state.budget.lastMonthBalance,
              historical_balance: state.budget.historicalBalance
            });
        }

        // 更新本地状态
        dispatch({ type: 'SET_BUDGET', payload: { monthlyAmount: amount, lastMonthBalance: state.budget.lastMonthBalance, historicalBalance: state.budget.historicalBalance } });
        setIsEditing(false);
      } catch (error) {
        console.error('设置预算失败:', error);
        alert('设置预算失败，请重试');
      }
    }
  };

  return (
    <section>
      <div className="row page-title"><h1>账本设置</h1><span className="subtle truncate">{state.ledger?.name}</span></div>
      <div className="preferences">
        <section className="panel stack">
          <h2><Users size={20} />记账人</h2>
          <div className="people">
            {bookkeepers.map(person => (
              <button key={person.id} aria-pressed={person.id === bkSelectId} onClick={() => setBkSelectId(person.id)}>
                <span>{person.name.slice(0, 1).toUpperCase()}</span>{person.name}
                {person.id === bkSelectId && <Check size={17} />}
              </button>
            ))}
          </div>
          <p className="subtle">切换后，新支出会记在所选身份下。</p>
          <button className="primary" onClick={handleSaveBookkeeper}
            disabled={bkSaving || !bkSelectId || bkSelectId === state.currentBookkeeper?.id}>
            {bkSelectId === state.currentBookkeeper?.id ? '当前记账人' : '切换记账人'}
          </button>
        </section>
        <section className="panel stack">
          <h2><Wallet size={20} />月度预算</h2>
          {isEditing ? (
            <form className="stack" onSubmit={e => { e.preventDefault(); handleSave(); }}>
              <label className="field">基础预算
                <input type="number" inputMode="decimal" required min="0.01" step="0.01" value={budgetAmount}
                  onChange={e => setBudgetAmount(e.target.value)} />
              </label>
              <div className="actions">
                <button type="button" className="secondary" onClick={() => {
                  setIsEditing(false);
                  setBudgetAmount(String(state.budget.monthlyAmount));
                }}>取消</button>
                <button className="primary">保存预算</button>
              </div>
            </form>
          ) : (
            <>
              <div className="info">
                <div className="row">基础预算<Money value={state.budget.monthlyAmount} /></div>
                <div className="row">历史结余<Money value={state.budget.historicalBalance} /></div>
                <div className="row">本月总预算<Money value={calculateEffectiveBudget(state.budget)} /></div>
              </div>
              <button className="secondary" onClick={() => setIsEditing(true)}><Pencil size={16} />修改预算</button>
            </>
          )}
        </section>
      </div>
    </section>
  );
};

export default BudgetSetting;
