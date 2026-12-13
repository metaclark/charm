-- v7: mã chuẩn tự tăng: dây V-1, charm C-1, hạt H-1.
-- Mã cũ giữ trong legacy_code để giỏ hàng / link chia sẻ cũ vẫn tra được.
-- Chạy lại nhiều lần cũng được: chỉ đổi những mã chưa đúng dạng, đánh số tiếp sau số lớn nhất,
-- theo thứ tự đang hiện trong tiệm (sort, ngày thêm, mã).
alter table public.cords add column if not exists legacy_code text;
alter table public.charms add column if not exists legacy_code text;
alter table public.beads add column if not exists legacy_code text;

do $$
declare
  pair text[];
begin
  foreach pair slice 1 in array array[['cords', 'V'], ['charms', 'C'], ['beads', 'H']] loop
    execute format($f$
      with base as (
        select coalesce(max(substring(code from '^%2$s-(\d+)$')::int), 0) as n
        from public.%1$I where code ~ '^%2$s-\d+$'
      ), todo as (
        select code, '%2$s-' || ((select n from base) + row_number() over (order by sort, created_at, code)) as new_code
        from public.%1$I where code !~ '^%2$s-\d+$'
      )
      update public.%1$I t
      set legacy_code = coalesce(t.legacy_code, t.code), code = todo.new_code
      from todo where t.code = todo.code
    $f$, pair[1], pair[2]);
  end loop;
end $$;
