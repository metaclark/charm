-- v2: giá mặc định cho dây / hạt, giá charm theo chỉ vàng.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại nhiều lần cũng được.

create table if not exists public.pricing (
  id integer primary key default 1 check (id = 1),
  gold_price integer not null default 0,
  gold_updated_at timestamptz,
  cord_default_price integer not null default 0,
  bead_default_price integer not null default 0
);
insert into public.pricing (id) values (1) on conflict do nothing;

-- Giá dây / hạt: null = theo giá mặc định
alter table public.cords alter column price drop not null;
alter table public.cords alter column price drop default;
alter table public.beads alter column price drop not null;
alter table public.beads alter column price drop default;

-- Charm: trọng lượng (chỉ) + tiền công
alter table public.charms add column if not exists weight_chi real;
alter table public.charms add column if not exists labor integer not null default 0;

-- Lần đầu: lấy giá phổ biến nhất làm giá mặc định, rồi bỏ giá riêng trùng giá đó
update public.pricing set cord_default_price = coalesce((select mode() within group (order by price) from public.cords where price is not null), 0)
  where id = 1 and cord_default_price = 0;
update public.pricing set bead_default_price = coalesce((select mode() within group (order by price) from public.beads where price is not null), 0)
  where id = 1 and bead_default_price = 0;
update public.cords set price = null where price = (select cord_default_price from public.pricing where id = 1);
update public.beads set price = null where price = (select bead_default_price from public.pricing where id = 1);

-- Quyền: ai cũng đọc, nhân viên sửa (giá vàng cập nhật hằng ngày)
alter table public.pricing enable row level security;
drop policy if exists "public read" on public.pricing;
create policy "public read" on public.pricing for select using (true);
drop policy if exists "admin write" on public.pricing;
create policy "admin write" on public.pricing for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.pricing to anon, authenticated;
grant insert, update, delete on public.pricing to authenticated;
