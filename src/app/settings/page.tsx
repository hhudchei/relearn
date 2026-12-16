'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppShell } from '@/components/AppShell';
import { db, SchedulerSettings, supabase, getStorageMode } from '@/utils/db';
import { recalculateAllFutureEvents } from '@/utils/scheduler';

export default function SettingsPage() {
  const router = useRouter();
  const { showToast, userMode, setUserMode } = useAppShell();

  const [name, setName] = useState('Scholar Name');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [highContrast, setHighContrast] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [level, setLevel] = useState(1);

  // Scheduler settings
  const [schedulerSettings, setSchedulerSettings] = useState<SchedulerSettings>({
    targetRetention: 0.80,
    shiftWindowDays: 1,
    reviewDurationMinutes: 20,
  });
  const [savingScheduler, setSavingScheduler] = useState(false);

  useEffect(() => {
    const fetchUserData = async () => {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setName(user.user_metadata?.name || user.email?.split('@')[0] || 'Scholar');
        }
      } else {
        setName(typeof window !== 'undefined' ? localStorage.getItem('relearn_guest_name') || 'Guest Scholar' : 'Guest Scholar');
      }
      
      const s = await db.schedulerSettings.get();
      setSchedulerSettings(s);
      
      const stats = await db.stats.get();
      const totalMinutes = stats.sessions.reduce((acc, sess) => acc + sess.durationMinutes, 0);
      setLevel(Math.floor(totalMinutes / 60) + 1);
      
      if (typeof window !== 'undefined') {
        const savedTheme = localStorage.getItem('relearn_theme');
        const isDark = savedTheme ? savedTheme === 'dark' : document.documentElement.classList.contains('dark');
        setThemeMode(isDark ? 'dark' : 'light');
        
        const savedContrast = localStorage.getItem('relearn_high_contrast');
        const isHighContrast = savedContrast === 'true';
        setHighContrast(isHighContrast);
        if (isHighContrast) document.documentElement.classList.add('high-contrast');
        else document.documentElement.classList.remove('high-contrast');
      }
    };
    
    fetchUserData();
  }, [userMode]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
  };
  
  const handleNameBlur = async () => {
    if (getStorageMode() === 'guest') {
      if (typeof window !== 'undefined') {
        localStorage.setItem('relearn_guest_name', name);
      }
    } else if (supabase) {
      const { error } = await supabase.auth.updateUser({
        data: { name: name }
      });
      if (!error) {
        showToast('Name updated successfully', 'success');
      }
    }
  };

  const toggleTheme = (mode: 'light' | 'dark') => {
    setThemeMode(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('relearn_theme', mode);
      if (mode === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      }
      showToast(`Switched to ${mode} mode`, 'success');
    }
  };

  const toggleHighContrast = () => {
    const newVal = !highContrast;
    setHighContrast(newVal);
    if (typeof window !== 'undefined') {
      localStorage.setItem('relearn_high_contrast', newVal.toString());
      if (newVal) {
        document.documentElement.classList.add('high-contrast');
      } else {
        document.documentElement.classList.remove('high-contrast');
      }
    }
    showToast(`High contrast ${newVal ? 'enabled' : 'disabled'}`, 'info');
  };

  const handleLogout = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.error('Error signing out of Supabase:', e);
      }
    }
    localStorage.removeItem('relearn_storage_mode');
    setUserMode('guest');
    showToast('Logged out of session', 'info');
    router.push('/login');
  };

  const saveSchedulerSettings = async (updated: SchedulerSettings) => {
    setSavingScheduler(true);
    try {
      await db.schedulerSettings.save(updated);
      setSchedulerSettings(updated);
      
      showToast('Recalculating future schedules...', 'info');
      await recalculateAllFutureEvents();
      
      showToast('Scheduling settings saved & events updated!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to save settings', 'error');
    } finally {
      setSavingScheduler(false);
    }
  };

  const retentionPct = Math.round(schedulerSettings.targetRetention * 100);

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-8 animate-fade-in">
      {/* Page Header */}
      <div>
        <h2 className="font-headline-lg text-2xl font-bold text-primary font-epilogue">Settings</h2>
        <p className="font-body-md text-sm text-on-surface-variant mt-1">Configure profile and app preferences.</p>
      </div>

      {/* Profile Header Segment */}
      <section className="flex items-center gap-6 p-6 rounded-2xl bg-white/40 backdrop-blur-xl border border-slate-100 shadow-soft">
        <div className="relative group">
          <div className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-sm bg-primary/10 flex items-center justify-center text-primary font-epilogue text-3xl font-bold">
            {name ? name.charAt(0).toUpperCase() : 'G'}
          </div>
          <button
            onClick={() => showToast('Avatar updates are simulated in this version', 'info')}
            className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer"
          >
            <span className="material-symbols-outlined text-white text-xl">photo_camera</span>
          </button>
          <div className="absolute bottom-0 right-0 w-6 h-6 bg-secondary rounded-full border-2 border-white flex items-center justify-center">
            <span className="material-symbols-outlined text-xs text-white icon-fill">auto_awesome</span>
          </div>
        </div>
        <div className="flex-grow">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 group max-w-xs">
              <input
                className="font-headline-md text-xl font-bold text-on-surface bg-transparent border-none p-0 focus:ring-0 w-full cursor-text font-epilogue"
                type="text"
                value={name}
                onChange={handleNameChange}
                onBlur={handleNameBlur}
                placeholder="Enter your name"
              />
            </div>
            <p className="font-label-md text-xs text-on-surface-variant flex items-center gap-1.5 font-semibold">
              Level {level} Learner <span className="w-1.5 h-1.5 bg-outline-variant rounded-full" /> {userMode === 'guest' ? 'Local Storage Session' : 'Cloud Session'}
            </p>
          </div>
        </div>
      </section>

      {/* Settings Groups */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-card-gap">

        {/* Appearance Group */}
        <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-primary text-xl">palette</span>
            <h3 className="font-headline-md text-base font-bold text-on-surface font-epilogue">Appearance</h3>
          </div>

          {/* Theme Switch */}
          <div className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-slate-50 gap-4">
            <div className="flex flex-col">
              <span className="font-label-md text-sm font-semibold text-on-surface">Display Mode</span>
              <span className="font-label-sm text-xs text-on-surface-variant">Switch between Light and Dark mode</span>
            </div>
            <div className="flex bg-slate-200/60 rounded-full p-1 border border-slate-200 self-start md:self-auto">
              <button
                onClick={() => toggleTheme('light')}
                className={`px-4 py-2 rounded-full font-label-md text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  themeMode === 'light' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-slate-300'
                }`}
              >
                <span className="material-symbols-outlined text-base">light_mode</span>
                Light
              </button>
              <button
                onClick={() => toggleTheme('dark')}
                className={`px-4 py-2 rounded-full font-label-md text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  themeMode === 'dark' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-slate-300'
                }`}
              >
                <span className="material-symbols-outlined text-base">dark_mode</span>
                Dark
              </button>
            </div>
          </div>

          {/* High Contrast */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
            <div className="flex flex-col">
              <span className="font-label-md text-sm font-semibold text-on-surface">High Contrast</span>
              <span className="font-label-sm text-xs text-on-surface-variant">Enhance UI visibility</span>
            </div>
            <button
              onClick={toggleHighContrast}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${highContrast ? 'bg-primary' : 'bg-slate-200'}`}
            >
              <span className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${highContrast ? 'right-1' : 'left-1'} shadow-sm`} />
            </button>
          </div>
        </div>

        {/* Notifications Group */}
        <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-primary text-xl">notifications</span>
            <h3 className="font-headline-md text-base font-bold text-on-surface font-epilogue">Notifications</h3>
          </div>
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
            <div className="flex flex-col">
              <span className="font-label-md text-sm font-semibold text-on-surface">Push Alerts</span>
              <span className="font-label-sm text-xs text-on-surface-variant">Streak goals and review reminders</span>
            </div>
            <button
              onClick={() => { setNotifications(!notifications); showToast(`Notifications ${!notifications ? 'enabled' : 'disabled'}`, 'info'); }}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${notifications ? 'bg-primary' : 'bg-slate-200'}`}
            >
              <span className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${notifications ? 'right-1' : 'left-1'} shadow-sm`} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Smart Scheduling Settings ───────────────────────────────────────── */}
      <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-soft flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-xl">psychology</span>
          </div>
          <div>
            <h3 className="font-headline-md text-base font-bold text-on-surface font-epilogue">Smart Scheduling</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">Controls the Ebbinghaus forgetting curve algorithm and time-aware review placement.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Target Retention */}
          <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-on-surface">Target Retention</p>
                <p className="text-[10px] text-on-surface-variant mt-0.5">Review when you&apos;ve forgotten this much</p>
              </div>
              <span className="text-2xl font-black text-primary font-epilogue">{retentionPct}%</span>
            </div>

            <input
              type="range"
              min={60} max={95} step={1}
              value={retentionPct}
              onChange={e => setSchedulerSettings(s => ({ ...s, targetRetention: Number(e.target.value) / 100 }))}
              className="w-full accent-primary cursor-pointer h-2 rounded-full"
            />
            <div className="flex justify-between text-[9px] text-slate-400 font-semibold">
              <span>60% (Relaxed)</span>
              <span>80% (Default)</span>
              <span>95% (Strict)</span>
            </div>
            <p className="text-[10px] text-on-surface-variant/70 leading-relaxed border-t border-slate-200 pt-2">
              <strong>Higher %</strong> = reviews are triggered sooner (shorter intervals, more reviews).<br/>
              <strong>Lower %</strong> = reviews are further apart (fewer reviews, some forgetting allowed).
            </p>
          </div>

          {/* Shift Window */}
          <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-on-surface">Date Shift Window</p>
                <p className="text-[10px] text-on-surface-variant mt-0.5">How far to move reviews when a day is busy</p>
              </div>
              <span className="text-2xl font-black text-tertiary font-epilogue">±{schedulerSettings.shiftWindowDays}</span>
            </div>

            <div className="flex items-center gap-3 justify-center">
              <button
                id="shift-window-dec"
                onClick={() => setSchedulerSettings(s => ({ ...s, shiftWindowDays: Math.max(0, s.shiftWindowDays - 1) }))}
                className="w-9 h-9 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-on-surface font-bold transition-colors cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-base">remove</span>
              </button>
              <span className="text-3xl font-black text-tertiary font-epilogue w-16 text-center">
                {schedulerSettings.shiftWindowDays}
              </span>
              <button
                id="shift-window-inc"
                onClick={() => setSchedulerSettings(s => ({ ...s, shiftWindowDays: Math.min(7, s.shiftWindowDays + 1) }))}
                className="w-9 h-9 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-on-surface font-bold transition-colors cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-base">add</span>
              </button>
            </div>
            <p className="text-center text-[10px] text-on-surface-variant font-semibold">days</p>

            <p className="text-[10px] text-on-surface-variant/70 leading-relaxed border-t border-slate-200 pt-2">
              <strong>0</strong> = never shift (show warning instantly).<br/>
              <strong>±1</strong> (default) = try ±1 day. Wider = higher chance of finding free time, but reviews drift from optimal.
            </p>
          </div>

          {/* Review Duration */}
          <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-on-surface">Review Duration</p>
                <p className="text-[10px] text-on-surface-variant mt-0.5">Average time to review one note</p>
              </div>
              <span className="text-2xl font-black text-secondary font-epilogue">{schedulerSettings.reviewDurationMinutes}</span>
            </div>

            <div className="flex items-center gap-3 justify-center">
              <button
                id="review-duration-dec"
                onClick={() => setSchedulerSettings(s => ({ ...s, reviewDurationMinutes: Math.max(5, s.reviewDurationMinutes - 5) }))}
                className="w-9 h-9 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-on-surface font-bold transition-colors cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-base">remove</span>
              </button>
              <span className="text-3xl font-black text-secondary font-epilogue w-16 text-center">
                {schedulerSettings.reviewDurationMinutes}
              </span>
              <button
                id="review-duration-inc"
                onClick={() => setSchedulerSettings(s => ({ ...s, reviewDurationMinutes: Math.min(120, s.reviewDurationMinutes + 5) }))}
                className="w-9 h-9 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-on-surface font-bold transition-colors cursor-pointer active:scale-95"
              >
                <span className="material-symbols-outlined text-base">add</span>
              </button>
            </div>
            <p className="text-center text-[10px] text-on-surface-variant font-semibold">minutes per note</p>

            <p className="text-[10px] text-on-surface-variant/70 leading-relaxed border-t border-slate-200 pt-2">
              Used to check if a day has enough free time from your Time Manager routines. If a day has less free time than this, the review gets shifted or flagged.
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end pt-2">
          <button
            id="save-scheduler-settings"
            onClick={() => saveSchedulerSettings(schedulerSettings)}
            disabled={savingScheduler}
            className="flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-on-primary font-semibold text-sm transition-all hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-base">{savingScheduler ? 'hourglass_empty' : 'save'}</span>
            {savingScheduler ? 'Saving…' : 'Save Scheduling Settings'}
          </button>
        </div>
      </div>

      {/* Logout Section */}
      <div className="mt-2 flex justify-center">
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-error font-semibold text-sm px-8 py-3 rounded-full hover:bg-error-container/30 border border-transparent hover:border-error-container transition-colors active:scale-95 cursor-pointer"
        >
          <span className="material-symbols-outlined">logout</span>
          Logout from Relearn
        </button>
      </div>
    </div>
  );
}
