import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Bookkeeper } from '../types';
import { setStoredBookkeeper } from '../utils/bookkeeperStorage';

interface BookkeeperPickerProps {
  ledgerId: string;
  onSelected: (bookkeeper: { id: string; name: string }) => void;
}

const BookkeeperPicker: React.FC<BookkeeperPickerProps> = ({ ledgerId, onSelected }) => {
  const [list, setList] = useState<Bookkeeper[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data, error: qErr } = await supabase
          .from('bookkeepers')
          .select('id, ledger_id, name, created_at')
          .eq('ledger_id', ledgerId)
          .order('name', { ascending: true });

        if (qErr) throw qErr;
        if (!cancelled) {
          setList((data as Bookkeeper[]) || []);
          if (data && data.length === 1) {
            setSelectedId(data[0].id);
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : '加载记账人失败');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [ledgerId]);

  const handleConfirm = () => {
    const bk = list.find((b) => b.id === selectedId);
    if (!bk) {
      setError('请选择记账人');
      return;
    }
    setStoredBookkeeper(ledgerId, { id: bk.id, name: bk.name });
    onSelected({ id: bk.id, name: bk.name });
  };

  return (
    <div className="entry">
      <div className="panel gate">
        <div className="gate-art"><img src="/tuixiu/mark.svg" alt="" /></div>
        <h1>今天谁来记账？</h1>
        <p>选择记账人，之后可以在设置里切换。</p>

        {error && (
          <div role="alert" className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-gray-600 py-8">加载中...</div>
        ) : list.length === 0 ? (
          <p className="text-center text-gray-600 text-sm mb-6">
            当前账本暂无记账人数据。请在 Supabase 的 <code className="text-xs bg-gray-100 px-1 rounded">bookkeepers</code> 表中为该账本添加记录后再试。
          </p>
        ) : (
          <>
            <div className="people mb-5">
              {list.map(b => (
                <button key={b.id} aria-pressed={selectedId === b.id} onClick={() => setSelectedId(b.id)}>
                  <span>{b.name.slice(0, 1).toUpperCase()}</span>{b.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!selectedId}
              className="primary"
            >
              进入应用
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default BookkeeperPicker;
