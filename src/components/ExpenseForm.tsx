import React, { useState, useEffect, useRef } from 'react';
import Sortable from 'sortablejs';
import { useBudget } from '../contexts/BudgetContext';
import { Money } from './Interface';
import { CalendarDays, Check, Grip } from 'lucide-react';
import { getCurrentDate } from '../utils/dateUtils';
import { format, parseISO } from 'date-fns';
import { supabase } from '../lib/supabase';
import { getTopFrequencyRecords, addFrequencyRecord, FrequencyRecord } from '../utils/frequencyUtils';

interface ExpenseFormProps {
  onClose: () => void;
  initialDate: string;
}

const ExpenseForm: React.FC<ExpenseFormProps> = ({ onClose, initialDate }) => {
  const { state, dispatch } = useBudget();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(initialDate);
  // 排序仅保存在本机，按账本和记账人隔离；新标签排在已有顺序之后。
  const orderKey = `expense-tag-order:${state.ledger?.id}:${state.currentBookkeeper?.id ?? 'guest'}`;
  const [order, setOrder] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(orderKey) ?? '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const positions = new Map(order.map((id, i) => [id, i]));
  const position = (id: string) => positions.get(id) ?? order.length;
  const tags = [...state.tags].sort((a, b) => position(a.id) - position(b.id));
  const [tag, setTag] = useState(tags[0]?.id || '');
  const quickNotes = tags.find(t => t.id === tag)?.quick_notes ?? [];
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sortable = Sortable.create(grid.current!, {
      delay: 350,
      touchStartThreshold: 5,
      forceFallback: true,
      fallbackTolerance: 4,
      animation: 160,
      chosenClass: 'shadow-lg',
      ghostClass: 'opacity-40',
      onEnd({ item, from, oldIndex, newIndex }) {
        if (oldIndex === undefined || oldIndex === newIndex) return;
        const ids = sortable.toArray();
        // 先恢复拖动前的 DOM，再由 React 按新顺序渲染。
        item.remove();
        from.insertBefore(item, from.children[oldIndex] ?? null);
        setOrder(ids);
        try {
          localStorage.setItem(orderKey, JSON.stringify(ids));
        } catch {
          alert('当前浏览器无法保存标签顺序');
        }
      }
    });
    return () => sortable.destroy();
  }, [orderKey]);
  const [outsideBudget, setOutsideBudget] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [frequencyRecords, setFrequencyRecords] = useState<FrequencyRecord[]>([]);

  // 加载高频记录
  useEffect(() => {
    const records = getTopFrequencyRecords().filter(record => state.tags.some(t => t.id === record.tagId));
    setFrequencyRecords(records);
  }, [state.tags]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!amount || !tag || !state.ledger) return;
    if (!state.currentBookkeeper) {
      alert('请先在设置中选择记账人');
      return;
    }
    
    const expenseAmount = parseFloat(amount);
    if (isNaN(expenseAmount) || expenseAmount <= 0) return;

    setIsSubmitting(true);
    
    try {
      // 提交到Supabase
      const { data, error } = await supabase
        .from('expenses')
        .insert({
          ledger_id: state.ledger.id,
          amount: expenseAmount,
          date,
          tag: state.tags.find(t => t.id === tag)?.name || '',
          description: note.trim() || null,
          bookkeeper_id: state.currentBookkeeper?.id ?? null,
          outside_budget: outsideBudget
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // 提交支出记录到本地状态
      dispatch({
        type: 'ADD_EXPENSE',
        payload: {
          ...data,
          bookkeeper_name: state.currentBookkeeper?.name ?? null
        }
      });

      // 添加高频记录
      const selectedTag = state.tags.find(t => t.id === tag);
      if (selectedTag) {
        addFrequencyRecord(selectedTag.id, selectedTag.name, selectedTag.color, expenseAmount);
      }

      onClose();
    } catch (error) {
      console.error('添加支出失败:', error);
      alert('添加支出失败，请重试');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="entry-form stack">
      <div className="row payment">
        <span>¥</span>
        <input type="number" id="amount" inputMode="decimal" value={amount} aria-label="支出金额"
          onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0.01" step="0.01" required />
        <label className="date-picker">
          <CalendarDays size={16} />{date === getCurrentDate() ? '今天' : date && format(parseISO(date), 'yy/MM/dd')}
          <input type="date" id="expense-date" value={date} onChange={e => setDate(e.target.value)} required aria-label="选择日期" />
        </label>
      </div>
      {/* 高频填写记录 */}
      {frequencyRecords.length > 0 && (
        <div className="frequent">
          <p className="text-xs text-gray-500 mb-2">快捷填写</p>
          <div className="flex gap-2 overflow-x-auto whitespace-nowrap">
            {frequencyRecords.map((record, index) => (
              <button
                key={index}
                type="button"
                onClick={() => {
                  setAmount(record.amount.toString());
                  setTag(record.tagId);
                }}
                className="px-2 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 flex items-center gap-1.5"
                style={{ backgroundColor: record.tagColor }}
              >
                <span>{record.tagName}</span>
                <span className="text-gray-700"><Money value={record.amount} /></span>
              </button>
            ))}
          </div>
        </div>
      )}
      
      <div>
        <div className="row mb-2"><strong>标签</strong><span className="subtle flex items-center gap-1"><Grip size={14} />长按排序</span></div>
        <div ref={grid} className="tag-grid grid grid-cols-3 gap-2 select-none" onContextMenu={e => e.preventDefault()}>
          {tags.map((t) => (
            <button
              key={t.id}
              data-id={t.id}
              aria-pressed={tag === t.id}
              type="button"
              onClick={() => setTag(t.id)}
              className={`min-w-0 ${tag === t.id ? 'chosen' : ''}`}
              style={{ backgroundColor: tag === t.id ? t.color : `color-mix(in srgb, ${t.color} 48%, white)`, WebkitTouchCallout: 'none' }}
            >
              <span className="block truncate text-center leading-tight">{t.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="expense-note" className="block font-semibold mb-2">
          备注
        </label>
        <textarea
          id="expense-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="写点备注（选填）"
          maxLength={500}
          rows={1}
          className="control resize-none"
        />
        {quickNotes.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {quickNotes.map(text => (
              <button key={text} type="button" onClick={() => setNote(text)}
                className={`rounded-full px-3 py-1.5 text-xs break-all ${note === text ? 'bg-teal-800 text-white' : 'bg-teal-50 text-teal-900'}`}>
                {text}
              </button>
            ))}
          </div>
        )}
      </div>

      {!tag && <p className="subtle">请先在「标签」中添加支出类别。</p>}
      <label className="flex items-center gap-2.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={outsideBudget}
          onChange={(e) => setOutsideBudget(e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 accent-teal-800 focus:ring-indigo-500"
        />
        <span className="text-sm text-gray-700">预算外支出 <small className="subtle">不计入本月预算</small></span>
      </label>
      
      <button className="primary" type="submit" disabled={isSubmitting || !tag || !amount}>
        <Check size={18} />{isSubmitting ? '保存中…' : '保存支出'}
      </button>
    </form>
  );
};

export default ExpenseForm;
