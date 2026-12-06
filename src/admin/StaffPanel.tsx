import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import type { AdminRow } from '../data/db';
import { db, toast } from './api';

/** Chủ tiệm thêm / bỏ email nhân viên được vào Admin. */
export function StaffPanel({ me, isOwner }: { me: string; isOwner: boolean }) {
  const [list, setList] = useState<AdminRow[] | null>(null);
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await db().from('admins').select('*').order('role').order('email');
    if (error) return toast(error.message);
    setList((data ?? []) as AdminRow[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return toast('Email chưa đúng');
    const { error } = await db().from('admins').insert({ email: e, role: 'staff' });
    if (error) return toast(error.code === '23505' ? 'Email này đã có' : error.message);
    setEmail('');
    toast(`Đã thêm ${e}`);
    load();
  };

  const remove = async (a: AdminRow) => {
    if (!confirm(`Bỏ quyền vào Admin của ${a.email}?`)) return;
    const { error } = await db().from('admins').delete().eq('email', a.email);
    if (error) return toast(error.message);
    load();
  };

  return (
    <div className="panel">
      {!isOwner && <p className="a-note warn"><Icon name="alert" size={14} />Chỉ chủ tiệm thêm hoặc bỏ nhân viên được.</p>}
      {isOwner && (
        <div className="staff-add">
          <input className="af-input" type="email" inputMode="email" autoCapitalize="none" placeholder="email nhân viên"
            value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="btn primary" onClick={add}><Icon name="plus" size={16} />Thêm</button>
        </div>
      )}
      <p className="a-note">Nhân viên mở trang /admin, chọn “Tạo tài khoản” bằng đúng email này và tự đặt mật khẩu. Nhân viên sửa được sản phẩm, nhóm; chỉ chủ tiệm sửa thông tin tiệm và danh sách này.</p>
      {!list ? <div className="a-loading"><span className="spinner" /></div> : (
        <div className="rows">
          {list.map((a) => (
            <div key={a.email} className="grow">
              <Icon name="user" size={18} />
              <span className="grow-name static"><b>{a.email}{a.email === me && ' (bạn)'}</b><span>{a.role === 'owner' ? 'Chủ tiệm' : 'Nhân viên'}</span></span>
              {isOwner && a.role !== 'owner' && (
                <button className="icon-btn ghost sm" aria-label={`Bỏ ${a.email}`} onClick={() => remove(a)}><Icon name="trash" size={15} /></button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
