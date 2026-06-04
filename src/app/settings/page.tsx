'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppShell } from '@/components/AppShell';

export default function SettingsPage() {
  const router = useRouter();
  const { showToast, userMode, setUserMode } = useAppShell();

  const [name, setName] = useState('Scholar Name');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [highContrast, setHighContrast] = useState(false);
  const [notifications, setNotifications] = useState(true);

  // Load settings on mount
  useEffect(() => {
    setName(userMode === 'guest' ? 'Guest Scholar' : 'Alex Johnson');
    
    // Check current theme from localStorage or html class
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('relearn_theme');
      const isDark = savedTheme ? savedTheme === 'dark' : document.documentElement.classList.contains('dark');
      setThemeMode(isDark ? 'dark' : 'light');
    }
  }, [userMode]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    // Persist local name change if guest
    if (userMode === 'guest' && typeof window !== 'undefined') {
      localStorage.setItem('relearn_guest_name', e.target.value);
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

  const handleLogout = () => {
    localStorage.removeItem('relearn_storage_mode');
    setUserMode('guest');
    showToast('Logged out of session', 'info');
    router.push('/login');
  };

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
            {userMode === 'guest' ? 'G' : 'AJ'}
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
                placeholder="Enter your name"
              />
            </div>
            <p className="font-label-md text-xs text-on-surface-variant flex items-center gap-1.5 font-semibold">
              Level 12 Learner <span className="w-1.5 h-1.5 bg-outline-variant rounded-full"></span> {userMode === 'guest' ? 'Guest Member' : 'Premium Member'}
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
                  themeMode === 'light'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-slate-300'
                }`}
              >
                <span className="material-symbols-outlined text-base">light_mode</span>
                Light
              </button>
              <button
                onClick={() => toggleTheme('dark')}
                className={`px-4 py-2 rounded-full font-label-md text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  themeMode === 'dark'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-slate-300'
                }`}
              >
                <span className="material-symbols-outlined text-base">dark_mode</span>
                Dark
              </button>
            </div>
          </div>

          {/* Accessibility Option */}
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
            <div className="flex flex-col">
              <span className="font-label-md text-sm font-semibold text-on-surface">High Contrast</span>
              <span className="font-label-sm text-xs text-on-surface-variant">Enhance UI visibility</span>
            </div>
            <button
              onClick={() => {
                setHighContrast(!highContrast);
                showToast(`High contrast ${!highContrast ? 'enabled' : 'disabled'}`, 'info');
              }}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${
                highContrast ? 'bg-primary' : 'bg-slate-200'
              }`}
            >
              <span className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${
                highContrast ? 'right-1' : 'left-1'
              } shadow-sm`} />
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
              onClick={() => {
                setNotifications(!notifications);
                showToast(`Notifications ${!notifications ? 'enabled' : 'disabled'}`, 'info');
              }}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${
                notifications ? 'bg-primary' : 'bg-slate-200'
              }`}
            >
              <span className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${
                notifications ? 'right-1' : 'left-1'
              } shadow-sm`} />
            </button>
          </div>
        </div>
      </div>

      {/* Logout Section */}
      <div className="mt-8 flex justify-center">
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
