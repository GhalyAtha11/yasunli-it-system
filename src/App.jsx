import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Clock,
  Wallet,
  KeyRound,
  Settings,
  LogOut,
  Building2,
  Terminal,
  MapPin,
} from 'lucide-react';
import { supabase } from './config/supabaseClient';
import { fetchUserSettings } from './services/settingsService';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ActivityPage from './pages/ActivityPage';
import AttendancePage from './pages/AttendancePage';
import PayrollPage from './pages/PayrollPage';
import NotesPage from './pages/NotesPage';
import SettingsPage from './pages/SettingsPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', code: 'M-01', icon: LayoutDashboard },
  { id: 'activity', label: 'Aktivitas', code: 'M-02', icon: ClipboardList },
  { id: 'attendance', label: 'Absen', code: 'M-03', icon: Clock },
  { id: 'payroll', label: 'Lembur & Gaji', code: 'M-04', icon: Wallet },
  { id: 'notes', label: 'Catatan', code: 'M-05', icon: KeyRound },
  { id: 'settings', label: 'Setting', code: 'M-06', icon: Settings },
];

const DEFAULT_SETTINGS = {
  gaji_pokok: 0,
  bpjs_percent: 4,
  vault_pin: '',
};

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefreshSignal((prev) => prev + 1);
  }, []);

  const loadSettings = useCallback(async (userId) => {
    try {
      const data = await fetchUserSettings(userId);
      setSettings({
        ...DEFAULT_SETTINGS,
        ...(data || {}),
        bpjs_percent:
          data?.bpjs_percent !== undefined && data?.bpjs_percent !== null
            ? Number(data.bpjs_percent)
            : 4,
      });
    } catch (err) {
      console.error('Gagal memuat pengaturan:', err.message);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      if (data.session?.user?.id) {
        loadSettings(data.session.user.id);
      }
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (nextSession?.user?.id) {
        loadSettings(nextSession.user.id);
      } else {
        setSettings(DEFAULT_SETTINGS);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadSettings]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setActiveTab('dashboard');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#e9eef4] flex items-center justify-center text-xs font-mono font-semibold text-slate-600 tracking-wider">
        INISIALISASI SISTEM...
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const user = session.user;
  const activeMenu = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#e9eef4] text-slate-900 flex flex-col md:flex-row tabular-figures">
      {/* Sidebar Gelap Slate */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="p-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-white truncate">
                IT System Activity
              </p>
              <p className="text-[11px] font-mono text-teal-400 truncate">
                YASUNLI // PLANT-3
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 pt-3.5 pb-1">
          <span className="text-[10px] font-mono font-semibold uppercase tracking-widest text-slate-400">
            NAVIGASI MODUL
          </span>
        </div>

        <nav className="flex-1 px-2.5 py-1 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span
                  className={`text-[10px] font-mono ${
                    isActive ? 'text-teal-100' : 'text-slate-500'
                  }`}
                >
                  {item.code}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 bg-slate-950/50 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-slate-800/80 border border-slate-700/80">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                SESSION USER
              </span>
              <Terminal className="w-3.5 h-3.5 text-teal-400" />
            </div>
            <p className="text-xs font-medium text-slate-200 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/70 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Area Konten Utama */}
      <div className="flex-1 md:pl-64 pb-20 md:pb-8 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-300 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-900 text-teal-400 rounded">
                {activeMenu.code}
              </span>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {activeMenu.label}
              </h1>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              PT Yasunli Abadi Utama Plastik / Homebase Plant 3
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-teal-50 text-teal-800 border border-teal-200">
              <MapPin className="w-3 h-3 text-teal-700" />
              <span>PLANT 3</span>
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* Isi Halaman */}
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardPage
              userId={user.id}
              gajiPokok={settings.gaji_pokok}
              bpjsPercent={settings.bpjs_percent ?? 4}
              vaultPin={settings.vault_pin}
              refreshSignal={refreshSignal}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityPage
              userId={user.id}
              userEmail={user.email}
              onDataChange={triggerRefresh}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendancePage
              userId={user.id}
              userEmail={user.email}
              onDataChange={triggerRefresh}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollPage
              userId={user.id}
              userEmail={user.email}
              gajiPokok={settings.gaji_pokok}
              bpjsPercent={settings.bpjs_percent ?? 4}
              onGoSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'notes' && (
            <NotesPage
              userId={user.id}
              vaultPin={settings.vault_pin}
              onGoSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              userId={user.id}
              settings={settings}
              onSaved={(updated) => {
                setSettings((prev) => ({
                  ...prev,
                  ...(updated || {}),
                }));
                triggerRefresh();
              }}
            />
          )}
        </main>
      </div>

      {/* Bottom Navigation Mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-900 text-slate-200 border-t border-slate-800 px-1 py-1.5 grid grid-cols-6 gap-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-md text-[10px] font-medium transition ${
                isActive
                  ? 'text-white bg-teal-600 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}