import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Expense, Tag } from '../types';

// 金额统一使用等宽数字，小号货币符号便于比较。
export function Money({ value, rounded = false }: { value: number; rounded?: boolean }) {
  const digits = rounded ? 0 : 2;
  return <span className="money"><span className="expense-currency">¥</span>{value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  })}</span>;
}

// 移动端从底部打开，桌面端居中。原生对话框负责焦点管理和 Esc。
export function Sheet({ title, onClose, children, back }: {
  title: string; onClose: () => void; children: ReactNode; back?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current!.scrollTop = 0;
  }, [title]);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div>
        <header className="sheet-title">
          {back}<h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="关闭"><X /></button>
        </header>
        <div className="sheet-body" key={title}>{children}</div>
      </div>
    </dialog>
  );
}

export function ExpenseTag({ name, tags }: { name: string; tags: Tag[] }) {
  const color = tags.find(tag => tag.name === name)?.color ?? '#dce4e5';
  return <span className="tag-label" style={{ background: `color-mix(in srgb, ${color} 55%, white)` }}>{name}</span>;
}

export function ExpenseRow({ item, tags, rank }: { item: Expense; tags: Tag[]; rank: number }) {
  return (
    <div className="record">
      <span className={`rank ${rank <= 3 ? 'top' : ''}`}>{rank}</span>
      <div className="min-w-0 flex-1">
        <div className="row">
          <ExpenseTag name={item.tag} tags={tags} />
          <Money value={item.amount} />
        </div>
        <p>{[item.date, item.bookkeeper_name, item.outside_budget && '预算外', item.description?.trim()].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}
