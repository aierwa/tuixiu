import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useBudget } from '../contexts/BudgetContext';
import type { Expense } from '../types';
import { ExpenseTag, Money } from './Interface';

interface Props {
  records: Expense[];
  ranked?: boolean;
  onDelete?: (id: string) => void;
}

const actionWidth = 78;

export default function DayRecords({ records, ranked, onDelete }: Props) {
  const { state } = useBudget();
  const [openId, setOpenId] = useState('');
  const [expandedId, setExpandedId] = useState('');
  const gesture = useRef({ x: 0, y: 0, moved: false, distance: 0 });
  // 按整个账本分配姓名颜色，切换日期、分类或排序时保持一致。
  const names = useMemo(() => {
    const authors = state.expenses.map(item => item.bookkeeper_name).filter(Boolean);
    return [...new Set(authors)].sort();
  }, [state.expenses]);

  // 只跟随横向手势，纵向滚动交给浏览器。松手只展开操作区，不执行删除。
  const move = (e: PointerEvent<HTMLButtonElement>, open: boolean) => {
    const row = e.currentTarget;
    if (!onDelete || !row.hasPointerCapture(e.pointerId)) return;
    const dx = gesture.current.x - e.clientX;
    if (!gesture.current.moved && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(gesture.current.y - e.clientY))) return;
    gesture.current.moved = true;
    gesture.current.distance = Math.max(0, Math.min(actionWidth, dx + (open ? actionWidth : 0)));
    row.style.setProperty('--drag', `${gesture.current.distance}px`);
  };

  return records.map((item, index) => {
    const open = openId === item.id;
    const expanded = expandedId === item.id;
    const name = item.bookkeeper_name;
    return (
      <div key={item.id} className="day-record">
        <button type="button" className="day-line" aria-expanded={expanded}
          title={onDelete ? '左滑或按左方向键显示删除' : undefined}
          style={{
            flexBasis: `calc(100% - var(--drag, ${open ? actionWidth : 0}px))`,
            touchAction: onDelete ? 'pan-y pinch-zoom' : undefined
          }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            gesture.current = { x: e.clientX, y: e.clientY, moved: false, distance: 0 };
            if (onDelete) e.currentTarget.setPointerCapture(e.pointerId);
            if (!open) setOpenId('');
          }}
          onPointerMove={e => move(e, open)}
          onPointerUp={e => {
            if (!gesture.current.moved) return;
            e.currentTarget.style.removeProperty('--drag');
            setOpenId(gesture.current.distance > actionWidth / 2 ? item.id : '');
          }}
          onPointerCancel={e => e.currentTarget.style.removeProperty('--drag')}
          onKeyDown={e => {
            if (!onDelete || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            setOpenId(e.key === 'ArrowLeft' ? item.id : '');
          }}
          onClick={e => {
            if (e.detail && gesture.current.moved) return;
            if (open) setOpenId('');
            else setExpandedId(expanded ? '' : item.id);
          }}>
          {ranked && <span className={`rank ${index < 3 ? 'top' : ''}`}>{index + 1}</span>}
          <span className="day-info">
            <ExpenseTag name={item.tag} tags={state.tags} />
            <span className="author" data-tone={names.indexOf(name) % 4}>{name || '未指定'}</span>
            {item.outside_budget && <span className="outside">预算外</span>}
            {item.description?.trim() && <span className="day-note">{item.description.trim()}</span>}
          </span>
          <Money value={item.amount} />
        </button>
        {onDelete && <button type="button" className="day-delete" disabled={!open} aria-hidden={!open}
          aria-label={`删除${item.tag}支出`} onClick={() => {
            setOpenId('');
            onDelete(item.id);
          }}><Trash2 size={16} />删除</button>}
      </div>
    );
  });
}
