import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { hasSupabase } from '../lib/supabase';
import { db, useAdminToast } from './api';
import { GroupsPanel } from './GroupsPanel';
import { Login } from './Login';
import { ProductList } from './ProductList';
import { usePricing } from './pricing';
import { ShopPanel } from './ShopPanel';
import { StaffPanel } from './StaffPanel';
import './admin.css';

type Tab = 'cords' | 'charms' | 'beads' | 'groups' | 'shop' | 'staff';
const TABS: { id: Tab; label: string }[] = [
  { id: 'cords', label: 'Vòng' },
  { id: 'charms', label: 'Charm' },
  { id: 'beads', label: 'Hạt' },
  { id: 'groups', label: 'Nhóm' },
  { id: 'shop', label: 'Tiệm' },
  { id: 'staff', label: 'Nhân viên' },
];

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [role, setRole] = useState<'owner' | 'staff' | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('admin-tab') as Tab) || 'charms');
  const msg = useAdminToast((s) => s.msg);

  useEffect(() => {
    document.title = 'Quản lý · Charm';
    if (!hasSupabase) return;
    db().auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db().auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const email = session?.user.email?.toLowerCase() ?? '';
  useEffect(() => {
    if (!email) return setRole(undefined);
    setRole(undefined);
    db().from('admins').select('role').eq('email', email).maybeSingle().then(({ data }) => setRole((data?.role as 'owner' | 'staff') ?? null));
  }, [email]);

  useEffect(() => { sessionStorage.setItem('admin-tab', tab); }, [tab]);
  const pricingMissing = usePricing((s) => s.missing);
  useEffect(() => { if (role) usePricing.getState().load(); }, [role]);

  if (!hasSupabase) {
    return (
      <div className="login"><div className="login-card">
        <Icon name="alert" size={28} />
        <h1>Chưa kết nối Supabase</h1>
        <p className="sub">Điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào file .env rồi chạy lại.</p>
      </div></div>
    );
  }
  if (session === undefined || (session && role === undefined)) return <div className="login"><span className="spinner" /></div>;
  if (!session) return <Login />;
  const logout = () => db().auth.signOut();

  if (role === null) {
    return (
      <div className="login"><div className="login-card">
        <Icon name="alert" size={28} />
        <h1>Chưa có quyền</h1>
        <p className="sub">{email} chưa được chủ tiệm thêm vào danh sách nhân viên.</p>
        <button className="btn primary block" onClick={logout}>Đăng xuất</button>
      </div></div>
    );
  }

  return (
    <div className="admin">
      <header className="a-top">
        <b>Quản lý</b>
        <span className="a-who">{role === 'owner' ? 'Chủ tiệm' : 'Nhân viên'}</span>
        <a className="icon-btn ghost" href="/" aria-label="Xem trang khách"><Icon name="store" /></a>
        <button className="icon-btn ghost" aria-label="Đăng xuất" onClick={logout}><Icon name="logout" /></button>
      </header>
      <nav className="a-tabs">
        {TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </nav>
      <main className="a-main">
        {pricingMissing && (
          <p className="a-note warn"><Icon name="alert" size={14} />Database chưa cập nhật: chạy file supabase/migrations/002_pricing_gold.sql trong Supabase → SQL Editor để dùng giá mặc định và giá vàng.</p>
        )}
        {(tab === 'cords' || tab === 'charms' || tab === 'beads') && <ProductList key={tab} kind={tab} />}
        {tab === 'groups' && <GroupsPanel />}
        {tab === 'shop' && <ShopPanel canEdit={role === 'owner'} />}
        {tab === 'staff' && <StaffPanel me={email} isOwner={role === 'owner'} />}
      </main>
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
