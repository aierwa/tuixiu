-- 已有账本的标签默认没有快速备注。
ALTER TABLE public.tags ADD COLUMN IF NOT EXISTS quick_notes TEXT[] NOT NULL DEFAULT '{}';
