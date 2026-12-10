-- v3: điểm gắn charm lên dây (tỉ lệ 0..1 theo khung hình + độ nghiêng).
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại nhiều lần cũng được.
-- Để trống = dùng điểm gắn mặc định (như trước).
alter table public.charms add column if not exists anchor_x real;
alter table public.charms add column if not exists anchor_y real;
alter table public.charms add column if not exists anchor_rot real;
