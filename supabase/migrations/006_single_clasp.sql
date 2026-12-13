-- v6: chỉ còn 1 loại khoá (khoá nhấn). Xoá các dây khoá bấm.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại nhiều lần cũng được.
-- Vòng cũ (giỏ hàng, link chia sẻ) dùng dây đã xoá sẽ tự đổi sang dây đầu tiên.
delete from public.cords where clasp = 'Khoá bấm';
alter table public.cords alter column clasp set default 'Khoá nhấn';
