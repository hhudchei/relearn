'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { db, getStorageMode, setStorageMode, Tag } from '@/utils/db';

// Toast Message Interface
interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
  id: string;
}

interface AppShellContextType {
  openDrawer: () => void;
  closeDrawer: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  userMode: 'guest' | 'supabase';
  setUserMode: (mode: 'guest' | 'supabase') => void;
  tags: Tag[];
  refreshTags: () => Promise<void>;
}

export const AppShellContext = React.createContext<AppShellContextType | null>(null);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [userMode, setUserModeState] = useState<'guest' | 'supabase'>('guest');
  const [tags, setTags] = useState<Tag[]>([]);
  const [stats, setStats] = useState<{ weeklyGoalHours: number; currentHours: number }>({ weeklyGoalHours: 20, currentHours: 0 });

  const calculateCurrentWeekHours = (sessions: { date: string; durationMinutes: number }[]) => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is Sunday
    const monday = new Date(today.setDate(diff));
    monday.setHours(0, 0, 0, 0);

    const mondayStr = monday.toLocaleDateString('en-CA');
    // Create a robust date range for current week
    const nextSunday = new Date(monday.getTime() + 86400000 * 6);
    nextSunday.setHours(23, 59, 59, 999);
    const sundayStr = nextSunday.toLocaleDateString('en-CA');

    let totalMinutes = 0;
    (sessions || []).forEach(session => {
      if (session.date >= mondayStr && session.date <= sundayStr) {
        totalMinutes += session.durationMinutes;
      }
    });

    return Math.round((totalMinutes / 60) * 10) / 10;
  };

  const fetchStats = async () => {
    try {
      const currentStats = await db.stats.get();
      const currentWeekHours = calculateCurrentWeekHours(currentStats.sessions || []);
      setStats({
        weeklyGoalHours: currentStats.weeklyGoalHours || 20,
        currentHours: currentWeekHours
      });
    } catch (e) {
      console.error('Error fetching stats in shell:', e);
    }
  };

  // Initialize storage mode, theme, and load tags
  useEffect(() => {
    setUserModeState(getStorageMode());
    refreshTags();
    fetchStats();

    // Initialize theme from localStorage or system preference
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('relearn_theme');
      const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initialDark = savedTheme === 'dark' || (!savedTheme && systemPrefersDark);
      
      if (initialDark) {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      }
    }
  }, []);

  // Fetch stats when drawer is opened
  useEffect(() => {
    if (isDrawerOpen) {
      fetchStats();
    }
  }, [isDrawerOpen]);

  const refreshTags = async () => {
    try {
      const allTags = await db.tags.getAll();
      setTags(allTags);
    } catch (e) {
      console.error('Error fetching tags in shell:', e);
    }
  };

  const setUserMode = (mode: 'guest' | 'supabase') => {
    setStorageMode(mode);
    setUserModeState(mode);
  };

  const openDrawer = () => setIsDrawerOpen(true);
  const closeDrawer = () => setIsDrawerOpen(false);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { message, type, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  // If onboarding/login route, skip layout shell scaffolding
  const isLoginPage = pathname === '/login';

  const handleLogout = () => {
    localStorage.removeItem('relearn_storage_mode');
    setUserMode('guest');
    closeDrawer();
    showToast('Logged out successfully', 'info');
    router.push('/login');
  };

  if (isLoginPage) {
    return (
      <AppShellContext.Provider value={{ openDrawer, closeDrawer, showToast, userMode, setUserMode, tags, refreshTags }}>
        {children}
        <ToastContainer toasts={toasts} />
      </AppShellContext.Provider>
    );
  }

  return (
    <AppShellContext.Provider value={{ openDrawer, closeDrawer, showToast, userMode, setUserMode, tags, refreshTags }}>
      <div className="flex flex-col min-h-screen">
        {/* Persistent Top App Bar */}
        <header className="fixed w-full top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md font-epilogue text-sm font-medium border-b border-slate-100 dark:border-slate-800 shadow-sm flex justify-between items-center px-6 py-4 h-16">
          <div className="flex items-center gap-3">
            <button
              onClick={openDrawer}
              className="p-2 text-[#89A6FB] rounded-full hover:bg-surface-container transition-colors active:scale-95 duration-200"
              aria-label="Open Navigation Drawer"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
          </div>

          <div className="absolute left-1/2 transform -translate-x-1/2 flex items-center">
            <h1
              onClick={() => router.push('/')}
              className="text-xl font-bold tracking-tight text-[#89A6FB] cursor-pointer active:scale-95 transition-transform duration-200"
            >
              Relearn
            </h1>
          </div>

          <button
            onClick={() => router.push('/settings')}
            className="p-2 text-[#89A6FB] rounded-full hover:bg-surface-container transition-colors active:scale-95 duration-200"
            aria-label="Settings"
          >
            <span className="material-symbols-outlined">settings</span>
          </button>
        </header>

        {/* Slide-out Navigation Drawer Overlay */}
        {isDrawerOpen && (
          <div className="fixed inset-0 z-50 flex animate-fade-in">
            <div className="w-[85%] max-w-sm h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-r border-slate-100 dark:border-slate-800 z-50">
              {/* User Profile Section */}
              <div className="px-8 pt-12 pb-8">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-[1.25rem] overflow-hidden shadow-md bg-primary/10 flex items-center justify-center text-primary font-epilogue text-xl font-bold">
                    {userMode === 'guest' ? 'G' : 'AJ'}
                  </div>
                  <div>
                    <h2 className="font-headline-md text-on-surface text-lg font-semibold">
                      {userMode === 'guest' ? 'Guest Scholar' : 'Alex Johnson'}
                    </h2>
                    <p className="font-label-md text-on-surface-variant/70 text-sm">
                      {userMode === 'guest' ? 'Local Storage Session' : 'Premium Scholar'}
                    </p>
                  </div>
                </div>

                {/* Progress Mini-Card */}
                <div className="bg-primary-container/10 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="font-label-sm text-primary uppercase tracking-wider text-xs font-semibold">Weekly Goal</span>
                    <span className="font-body-md font-bold text-on-primary-container text-sm">
                      {stats.currentHours} / {stats.weeklyGoalHours} hours
                    </span>
                  </div>
                  {/* Circular Progress Ring */}
                  <div className="relative w-10 h-10">
                    <svg className="w-full h-full -rotate-90">
                      <circle className="text-slate-100 dark:text-slate-800" cx="20" cy="20" fill="transparent" r="16" stroke="currentColor" strokeWidth="4"></circle>
                      <circle
                        className="text-primary"
                        cx="20"
                        cy="20"
                        fill="transparent"
                        r="16"
                        stroke="currentColor"
                        strokeDasharray="100"
                        strokeDashoffset={Math.max(0, 100 - Math.min(100, Math.round((stats.currentHours / (stats.weeklyGoalHours || 1)) * 100)))}
                        strokeWidth="4"
                      ></circle>
                    </svg>
                  </div>
                </div>
              </div>

              {/* Menu Items */}
              <nav className="flex-1 px-4 space-y-2">
                <Link
                  href="/time-manager"
                  onClick={closeDrawer}
                  className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all group active:scale-95 ${
                    pathname === '/time-manager' ? 'bg-primary-container/10 text-primary' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-[#89A6FB] group-hover:scale-110 transition-transform">alarm</span>
                  <span className="font-label-md font-semibold">Time Manager</span>
                </Link>

                <Link
                  href="/tags"
                  onClick={closeDrawer}
                  className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all group active:scale-95 ${
                    pathname === '/tags' ? 'bg-primary-container/10 text-primary' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-[#89A6FB] group-hover:scale-110 transition-transform">label</span>
                  <span className="font-label-md font-semibold">Tag Manager</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={closeDrawer}
                  className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all group active:scale-95 ${
                    pathname === '/settings' ? 'bg-primary-container/10 text-primary' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-[#89A6FB] group-hover:scale-110 transition-transform">settings</span>
                  <span className="font-label-md font-semibold">Settings</span>
                </Link>

                <div className="mx-4 my-2 h-[1px] bg-slate-100"></div>

                <Link
                  href="/trash"
                  onClick={closeDrawer}
                  className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-on-surface-variant hover:bg-surface-container-high transition-all group active:scale-95 ${
                    pathname === '/trash' ? 'bg-primary-container/10 text-primary' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-slate-400 group-hover:scale-110 transition-transform">delete</span>
                  <span className="font-label-md font-semibold">Trash Can</span>
                </Link>
              </nav>

              {/* Bottom Action */}
              <div className="p-6 pb-12">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-error/5 text-error font-label-md font-bold border border-error/10 hover:bg-error/10 transition-colors active:scale-95"
                >
                  <span className="material-symbols-outlined">logout</span>
                  {userMode === 'guest' ? 'Exit Guest Mode' : 'Logout'}
                </button>
              </div>
            </div>

            {/* Scrim background */}
            <div onClick={closeDrawer} className="flex-1 h-full bg-slate-900/10 cursor-pointer"></div>
          </div>
        )}

        {/* Main Content Area (padding-top: 16 (header), padding-bottom: 24 (nav footer)) */}
        <main className="flex-grow pt-16 pb-24 min-h-screen w-full">
          {children}
        </main>

        {/* Persistent Bottom Nav Bar (Mobile-first) */}
        <nav className="fixed bottom-0 left-0 w-full z-45 flex justify-around items-center px-4 pt-3 pb-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-t-[2rem] border-t border-slate-100 dark:border-slate-800 shadow-[0_-8px_30px_rgb(137,166,251,0.1)]">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center relative transition-all duration-300 active:scale-90 group ${
              pathname === '/' ? 'text-[#3c5aaa]' : 'text-slate-400 dark:text-slate-500 hover:text-blue-400'
            }`}
          >
            {pathname === '/' && <div className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-[#3c5aaa]"></div>}
            <span className="material-symbols-outlined mb-1 group-hover:scale-110 transition-transform" style={{ fontVariationSettings: pathname === '/' ? "'FILL' 1" : "'FILL' 0" }}>home</span>
            <span className="font-epilogue text-[10px] font-semibold uppercase tracking-wider">Home</span>
          </Link>

          <Link
            href="/schedule"
            className={`flex flex-col items-center justify-center relative transition-all duration-300 active:scale-90 group ${
              pathname === '/schedule' ? 'text-[#3c5aaa]' : 'text-slate-400 dark:text-slate-500 hover:text-blue-400'
            }`}
          >
            {pathname === '/schedule' && <div className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-[#3c5aaa]"></div>}
            <span className="material-symbols-outlined mb-1 group-hover:scale-110 transition-transform" style={{ fontVariationSettings: pathname === '/schedule' ? "'FILL' 1" : "'FILL' 0" }}>calendar_today</span>
            <span className="font-epilogue text-[10px] font-semibold uppercase tracking-wider">Schedule</span>
          </Link>

          {/* Quick Create Button triggers dialog / options */}
          <Link
            href="/create/manual"
            className={`flex flex-col items-center justify-center relative transition-all duration-300 active:scale-90 group ${
              pathname.startsWith('/create') ? 'text-[#3c5aaa]' : 'text-slate-400 dark:text-slate-500 hover:text-blue-400'
            }`}
          >
            {pathname.startsWith('/create') && <div className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-[#3c5aaa]"></div>}
            <span className="material-symbols-outlined mb-1 group-hover:scale-110 transition-transform" style={{ fontVariationSettings: pathname.startsWith('/create') ? "'FILL' 1" : "'FILL' 0" }}>add_circle</span>
            <span className="font-epilogue text-[10px] font-semibold uppercase tracking-wider">Create</span>
          </Link>

          <Link
            href="/stats"
            className={`flex flex-col items-center justify-center relative transition-all duration-300 active:scale-90 group ${
              pathname === '/stats' ? 'text-[#3c5aaa]' : 'text-slate-400 dark:text-slate-500 hover:text-blue-400'
            }`}
          >
            {pathname === '/stats' && <div className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-[#3c5aaa]"></div>}
            <span className="material-symbols-outlined mb-1 group-hover:scale-110 transition-transform" style={{ fontVariationSettings: pathname === '/stats' ? "'FILL' 1" : "'FILL' 0" }}>bar_chart</span>
            <span className="font-epilogue text-[10px] font-semibold uppercase tracking-wider">Stats</span>
          </Link>

          <Link
            href="/library"
            className={`flex flex-col items-center justify-center relative transition-all duration-300 active:scale-90 group ${
              pathname === '/library' || pathname.startsWith('/library/') ? 'text-[#3c5aaa]' : 'text-slate-400 dark:text-slate-500 hover:text-blue-400'
            }`}
          >
            {(pathname === '/library' || pathname.startsWith('/library/')) && <div className="absolute -top-2 w-1.5 h-1.5 rounded-full bg-[#3c5aaa]"></div>}
            <span className="material-symbols-outlined mb-1 group-hover:scale-110 transition-transform" style={{ fontVariationSettings: (pathname === '/library' || pathname.startsWith('/library/')) ? "'FILL' 1" : "'FILL' 0" }}>menu_book</span>
            <span className="font-epilogue text-[10px] font-semibold uppercase tracking-wider">Library</span>
          </Link>
        </nav>

        {/* Global Toast Alerts */}
        <ToastContainer toasts={toasts} />
      </div>
    </AppShellContext.Provider>
  );
}

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="fixed bottom-24 right-4 left-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-xl shadow-lg text-white font-label-md text-sm max-w-sm mx-auto flex items-center gap-2 pointer-events-auto animate-fade-in ${
            t.type === 'error' ? 'bg-error' : t.type === 'info' ? 'bg-[#3c5aaa]' : 'bg-[#49654d]'
          }`}
        >
          <span className="material-symbols-outlined text-base">
            {t.type === 'error' ? 'error' : t.type === 'info' ? 'info' : 'check_circle'}
          </span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

// Custom hook to consume AppShell state
export function useAppShell() {
  const context = React.useContext(AppShellContext);
  if (!context) {
    throw new Error('useAppShell must be used within an AppShellProvider');
  }
  return context;
}
