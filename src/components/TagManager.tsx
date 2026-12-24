import React, { useState } from 'react';
import { useBudget } from '../contexts/BudgetContext';
import { supabase } from '../lib/supabase';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Sheet } from './Interface';

interface TagFormData {
  name: string;
  color: string;
}

// 标签底色搭配深色文字，保留原有色板的顺序。
const defaultColors = [
  '#FFCDD2', // 浅粉色（加深）
  '#B2EBF2', // 浅青色（加深）
  '#C8E6C9', // 浅绿色（加深）
  '#FFE0B2', // 浅橙色（加深）
  '#E1BEE7', // 浅紫色（加深）
  '#BBDEFB', // 浅蓝色（加深）
  '#FFF9C4', // 浅黄色（加深）
  '#CFD8DC', // 浅灰色（加深）
  '#FFAB91', // 浅珊瑚色（加深）
  '#A5D6A7', // 浅薄荷色（加深）
  '#F5ACCB', // 玫瑰粉
  '#96D9BD', // 海沫绿
  '#D8EA94', // 青柠黄
  '#FFD477', // 蜂蜜金
  '#B5BEF5', // 长春花蓝
  '#E5C3AA', // 奶茶棕
  '#93CCEB', // 晴空蓝
  '#C6B0EF', // 藤紫
  '#EBA9A1', // 陶土红
  '#C5CCAA'  // 鼠尾草绿
];

const TagManager: React.FC = () => {
  const { state, dispatch } = useBudget();
  const [isAdding, setIsAdding] = useState(false);
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [formData, setFormData] = useState<TagFormData>({
    name: '',
    color: defaultColors[0]
  });

  const [notes, setNotes] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  // 直接保存标签时，也收下输入框中尚未点加号的备注。
  const nextNotes = draft.trim() && !notes.includes(draft.trim()) ? [...notes, draft.trim()] : notes;

  const addNote = () => {
    setNotes(nextNotes);
    setDraft('');
  };

  // 处理添加标签
  const handleAddTag = async () => {
    if (formData.name.trim() && state.ledger) {
      try {
        // 提交到Supabase
        const { data, error } = await supabase
          .from('tags')
          .insert({
            ledger_id: state.ledger.id,
            name: formData.name.trim(),
            color: formData.color,
            ...(nextNotes.length > 0 && { quick_notes: nextNotes })
          })
          .select()
          .single();

        if (error) {
          throw error;
        }

        // 提交到本地状态
        dispatch({
          type: 'ADD_TAG',
          payload: data
        });
        cancelAction();
      } catch (error) {
        console.error('添加标签失败:', error);
        alert('添加标签失败，请重试');
      }
    }
  };

  // 处理编辑标签
  const handleEditTag = async () => {
    if (editingTag && formData.name.trim()) {
      try {
        // 提交到Supabase
        // 只在备注有变化时写入，避免改名称或颜色时覆盖其他人的备注。
        const original = state.tags.find(t => t.id === editingTag)?.quick_notes ?? [];
        const notesChanged = original.length !== nextNotes.length || original.some((text, i) => text !== nextNotes[i]);
        const { data, error } = await supabase
          .from('tags')
          .update({
            name: formData.name.trim(),
            color: formData.color,
            ...(notesChanged && { quick_notes: nextNotes })
          })
          .eq('id', editingTag)
          .select()
          .single();

        if (error) {
          throw error;
        }

        // 提交到本地状态
        dispatch({
          type: 'UPDATE_TAG',
          payload: data
        });
        cancelAction();
      } catch (error) {
        console.error('编辑标签失败:', error);
        alert('编辑标签失败，请重试');
      }
    }
  };

  // 处理删除标签
  const handleDeleteTag = async (id: string) => {
    if (window.confirm('确定要删除这个标签吗？')) {
      try {
        // 从Supabase中删除
        const { error } = await supabase
          .from('tags')
          .delete()
          .eq('id', id);

        if (error) {
          throw error;
        }

        // 从本地状态中删除
        dispatch({ type: 'DELETE_TAG', payload: id });
        cancelAction();
      } catch (error) {
        console.error('删除标签失败:', error);
        alert('删除标签失败，请重试');
      }
    }
  };

  // 开始编辑标签
  const startEditTag = (id: string) => {
    const tag = state.tags.find(t => t.id === id);
    if (tag) {
      setFormData({ name: tag.name, color: tag.color });
      setNotes(tag.quick_notes ?? []);
      setDraft('');
      setIsAdding(false);
      setEditingTag(id);
    }
  };

  // 取消添加/编辑
  const cancelAction = () => {
    setNotes([]);
    setDraft('');
    setFormData({ name: '', color: defaultColors[0] });
    setIsAdding(false);
    setEditingTag(null);
  };

  return (
    <section>
      <div className="row page-title">
        <h1>标签管理</h1>
        <button className="primary compact" onClick={() => setIsAdding(true)}><Plus size={18} />添加标签</button>
      </div>
      <div className="tag-cards">
        {state.tags.map(tag => (
          <button className="panel" key={tag.id} onClick={() => startEditTag(tag.id)}
            style={{ background: `linear-gradient(125deg, color-mix(in srgb, ${tag.color} 56%, white), color-mix(in srgb, ${tag.color} 25%, white))` }}>
            <span className="row"><b>{tag.name}</b><Pencil size={15} /></span>
            <span className="notes-preview">{tag.quick_notes?.join(' · ') || '添加快速备注'}</span>
          </button>
        ))}
      </div>
      {!state.tags.length && <p className="empty">先添加一个支出标签吧</p>}
      {(isAdding || editingTag) && (
        <Sheet title={editingTag ? '编辑标签' : '添加标签'} onClose={cancelAction}>
          <div className="stack">
            <div>
              <label htmlFor="tag-name" className="block text-sm font-medium text-gray-700 mb-1">
                标签名称
              </label>
              <input
                type="text"
                id="tag-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="control"
                placeholder="请输入标签名称"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                标签颜色
              </label>
              <div className="grid grid-cols-5 gap-2">
                {defaultColors.map((color) => (
                  <button
                    key={color}
                    aria-label={`标签颜色 ${color}`}
                    aria-pressed={formData.color === color}
                    type="button"
                    onClick={() => setFormData({ ...formData, color })}
                    className={`w-full h-10 rounded-lg cursor-pointer transition-all duration-300 ${formData.color === color ? 'ring-2 ring-teal-800 ring-offset-2' : ''}`}
                    style={{ backgroundColor: color }}
                  >
                    {formData.color === color && <span aria-hidden="true" className="text-slate-800">✓</span>}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="quick-note" className="block text-sm font-medium text-gray-700 mb-1">快速备注</label>
              <div className="flex gap-2">
                <input id="quick-note" placeholder="输入一条，如衣服" maxLength={500}
                  className="control min-w-0 flex-1"
                  value={draft} onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      addNote();
                    }
                  }} />
                <button type="button" aria-label="添加快速备注" disabled={!draft.trim()}
                  className="rounded-lg bg-teal-50 text-teal-800 text-xl w-11 disabled:opacity-50"
                  onClick={addNote}>+</button>
              </div>
              {notes.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {notes.map(text => (
                    <button key={text} type="button" aria-label={`移除备注 ${text}`}
                      className="rounded-full px-3 py-1.5 text-sm break-all" style={{ backgroundColor: formData.color }}
                      onClick={() => setNotes(notes.filter(item => item !== text))}>
                      {text} <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="actions">
              {editingTag && <button className="secondary danger" aria-label="删除标签" onClick={() => handleDeleteTag(editingTag)}><Trash2 size={18} /></button>}
              <button className="primary" disabled={!formData.name.trim()} onClick={editingTag ? handleEditTag : handleAddTag}>
                {editingTag ? '保存标签' : '添加标签'}
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </section>
  );
};

export default TagManager;
