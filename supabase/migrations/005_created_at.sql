-- v5: ngày thêm sản phẩm (để sắp xếp "Mới thêm" / "Mới nhất").
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại nhiều lần cũng được.
-- Sản phẩm có sẵn sẽ cùng ngày chạy migration.
alter table public.cords add column if not exists created_at timestamptz not null default now();
alter table public.charms add column if not exists created_at timestamptz not null default now();
alter table public.beads add column if not exists created_at timestamptz not null default now();
