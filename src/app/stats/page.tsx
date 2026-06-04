'use client';

import React, { useState, useEffect } from 'react';
import { db, StudyStats } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function StatsPage() {
  const { showToast } = useAppShell();
  const [stats, setStats] = useState<StudyStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const studyStats = await db.stats.get();
        setStats(studyStats);
      } catch (e) {
        console.error('Error fetching statistics:', e);
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, []);

  // Format total study hours
  const getTotalHours = () => {
    if (!stats) return 0;
    const totalMinutes = stats.sessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
    return Math.round((totalMinutes / 60) * 10) / 10;
  };

  // Focus Ring calculations
  const getWeeklyPercentage = () => {
    if (!stats) return 0;
    const totalMinutesThisWeek = stats.sessions
      .slice(-7) // Approximate last 7 sessions
      .reduce((acc, curr) => acc + curr.durationMinutes, 0);
    const hoursThisWeek = totalMinutesThisWeek / 60;
    const percentage = Math.min(Math.round((hoursThisWeek / stats.weeklyGoalHours) * 100), 100);
    return percentage;
  };

  // Helper to determine consistency map colors
  const getSessionColorClass = (minutes: number) => {
    if (minutes === 0) return 'bg-surface-variant';
    if (minutes < 30) return 'bg-secondary-fixed';
    if (minutes < 60) return 'bg-secondary-fixed-dim';
    return 'bg-secondary'; // deep green for > 60 minutes
  };

  // Generates consistency map data for the last 12 weeks (84 days)
  const renderConsistencyMap = () => {
    if (!stats) return null;

    const cells = [];
    const today = new Date();
    
    // We want 12 columns of 7 days (representing weeks Sunday to Saturday)
    // Map dates starting 84 days ago
    const startDate = new Date();
    startDate.setDate(today.getDate() - 83); // last 12 weeks

    const dateSessionsMap = new Map<string, number>();
    stats.sessions.forEach((s) => dateSessionsMap.set(s.date, s.durationMinutes));

    // Group dates into 12 columns (weeks)
    for (let w = 0; w < 12; w++) {
      const weekCells = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startDate);
        cellDate.setDate(startDate.getDate() + (w * 7 + d));
        cellDate.setHours(0, 0, 0, 0);

        const dateStr = cellDate.toLocaleDateString('en-CA');
        const minutes = dateSessionsMap.get(dateStr) || 0;
        const isFuture = cellDate > today;

        let cellStyle = getSessionColorClass(minutes);
        if (isFuture) {
          cellStyle = 'border border-slate-200 bg-transparent';
        }

        const dateFormatted = cellDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const titleText = isFuture ? `Future` : `${dateFormatted}: ${minutes} mins studied`;

        weekCells.push(
          <div
            key={`day-${w}-${d}`}
            className={`w-4 h-4 rounded-[4px] transition-all duration-300 hover:scale-110 cursor-pointer ${cellStyle}`}
            title={titleText}
            onClick={() => !isFuture && showToast(`${minutes} minutes studied on ${dateFormatted}`, 'info')}
          />
        );
      }

      cells.push(
        <div key={`week-${w}`} className="flex flex-col gap-2">
          {weekCells}
        </div>
      );
    }

    return cells;
  };

  if (loading || !stats) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const weeklyPercent = getWeeklyPercentage();
  const strokeDashoffset = 314.159 - (314.159 * weeklyPercent) / 100;

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 grid grid-cols-1 md:grid-cols-12 gap-card-gap animate-fade-in">
      {/* Header */}
      <div className="md:col-span-12 mb-4">
        <h2 className="font-headline-xl text-3xl font-bold text-on-surface font-epilogue">Analytics</h2>
        <p className="font-body-lg text-lg text-on-surface-variant mt-2">Your progress, visualized.</p>
      </div>

      {/* Bento Grid: Streak Card */}
      <div className="md:col-span-8 bg-white rounded-[2rem] p-8 shadow-soft relative overflow-hidden flex flex-col justify-center items-start min-h-[280px] border border-slate-100 group">
        {/* Glassmorphic Background Blobs */}
        <div className="absolute -right-20 -top-20 w-72 h-72 bg-tertiary-fixed rounded-full mix-blend-multiply filter blur-[40px] opacity-40 group-hover:scale-105 transition-transform duration-700 pointer-events-none"></div>
        <div className="absolute -right-10 top-20 w-48 h-48 bg-primary-fixed rounded-full mix-blend-multiply filter blur-[30px] opacity-50 pointer-events-none"></div>
        
        <div className="relative z-10">
          <h3 className="font-headline-md text-lg font-bold text-on-surface mb-2 font-epilogue">Daily Streak</h3>
          <div className="flex items-baseline gap-4 mt-2">
            <span className="font-headline-xl text-8xl tracking-tighter leading-none font-black text-tertiary font-epilogue">
              {stats.streak}
            </span>
            <span className="font-headline-md text-lg text-on-surface-variant font-semibold">days</span>
          </div>
          <div className="inline-flex items-center gap-2 mt-8 px-4 py-2 bg-secondary-fixed/50 backdrop-blur-sm rounded-full text-on-secondary-fixed font-label-md text-xs border border-secondary-fixed font-semibold">
            <span className="material-symbols-outlined text-secondary text-base icon-fill">local_fire_department</span>
            Consistency level: {stats.streak >= 5 ? 'Top 10% this week!' : 'Keep going! Keep the fire burning.'}
          </div>
        </div>
      </div>

      {/* Bento Grid: Focus Progress Ring */}
      <div className="md:col-span-4 bg-white rounded-[2rem] p-8 shadow-soft flex flex-col items-center justify-center relative overflow-hidden border border-slate-100 min-h-[280px]">
        <h3 className="font-headline-lg text-lg font-bold text-on-surface w-full text-left mb-4 font-epilogue">Focus Goal</h3>
        <div className="relative w-40 h-40 flex items-center justify-center my-auto">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 120 120">
            {/* Background Track */}
            <circle className="text-slate-100" cx="60" cy="60" fill="transparent" r="50" stroke="currentColor" strokeWidth="12"></circle>
            {/* Progress Track */}
            <circle
              className="text-[#3c5aaa] drop-shadow-sm transition-all duration-1000 ease-out"
              cx="60"
              cy="60"
              fill="transparent"
              r="50"
              stroke="currentColor"
              strokeDasharray="314.159"
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              strokeWidth="12"
            ></circle>
          </svg>
          <div className="absolute flex flex-col items-center justify-center">
            <span className="font-headline-xl text-3xl font-bold text-primary font-epilogue">{weeklyPercent}%</span>
            <span className="font-label-sm text-[9px] text-on-surface-variant uppercase tracking-wider font-bold mt-1">Weekly</span>
          </div>
        </div>
        <p className="text-xs text-on-surface-variant font-semibold mt-4 text-center w-full">
          {getTotalHours()} total hours studied. Goal is {stats.weeklyGoalHours} hrs/week.
        </p>
      </div>

      {/* Consistency Heatmap */}
      <div className="md:col-span-12 bg-white rounded-[2rem] p-8 shadow-soft border border-slate-100 mt-4">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="font-headline-lg text-lg font-bold text-on-surface font-epilogue">Consistency Map</h3>
            <p className="text-xs text-on-surface-variant mt-1">Your learning rhythm over the last 12 weeks.</p>
          </div>
          <div className="flex items-center gap-2 text-[10px] tracking-wider text-on-surface-variant font-bold">
            <span>Less</span>
            <div className="w-3 h-3 rounded-[3px] bg-surface-variant"></div>
            <div className="w-3 h-3 rounded-[3px] bg-secondary-fixed"></div>
            <div className="w-3 h-3 rounded-[3px] bg-secondary-fixed-dim"></div>
            <div className="w-3 h-3 rounded-[3px] bg-secondary"></div>
            <span>More</span>
          </div>
        </div>

        {/* Heatmap Columns Scroll */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
          {renderConsistencyMap()}
        </div>
      </div>
    </div>
  );
}
