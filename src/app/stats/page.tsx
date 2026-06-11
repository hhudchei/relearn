'use client';

import React, { useState, useEffect } from 'react';
import { db, StudyStats, Note, CalendarEvent, Tag } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

// ─── Derived data shape ────────────────────────────────────────────────────────
interface DerivedStats {
  // From StudyStats
  streak: number;
  longestStreak: number;
  weeklyGoalHours: number;
  sessions: { date: string; durationMinutes: number }[];
  // From Notes
  totalNotes: number;
  spacedNotes: number;
  oneOffNotes: number;
  overdueNotes: number;
  avgEaseFactor: number;
  // From Events
  totalEvents: number;
  completedEvents: number;
  // Tag distribution: [{name, count, color}]
  tagDistribution: { name: string; count: number; color: string; icon: string }[];
}

function hexToRgb(hex: string): string {
  if (!hex.startsWith('#')) return '99, 102, 241';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

// Preset tag color map → hex
const PRESET_HEX: Record<string, string> = {
  primary: '#3c5aaa',
  secondary: '#49654d',
  tertiary: '#715c00',
  outline: '#747682',
  error: '#ba1a1a',
};

function resolveColor(color: string): string {
  if (color.startsWith('#')) return color;
  return PRESET_HEX[color] ?? '#3c5aaa';
}

export default function StatsPage() {
  const { showToast, tags } = useAppShell();
  const [derived, setDerived] = useState<DerivedStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [rawStats, notes, events] = await Promise.all([
          db.stats.get(),
          db.notes.getAll(),
          db.events.getAll(),
        ]);

        const today = new Date().toLocaleDateString('en-CA');

        // ── Note-level stats ───────────────────────────────────────────────
        const spacedNotes = notes.filter(n => n.scheduling_type === 'spaced').length;
        const oneOffNotes = notes.filter(n => n.scheduling_type === 'one-off').length;
        const overdueNotes = notes.filter(n => {
          const d = n.next_review_date;
          return d && d !== 'N/A' && d < today;
        }).length;
        const avgEaseFactor =
          notes.length > 0
            ? Math.round((notes.reduce((a, n) => a + n.easeFactor, 0) / notes.length) * 100) / 100
            : 2.5;

        // ── Event-level stats ──────────────────────────────────────────────
        const reviewEvents = events.filter(e => e.type === 'review');
        const completedEvents = reviewEvents.filter(e => e.completed).length;

        // ── Tag distribution ───────────────────────────────────────────────
        const tagCountMap = new Map<string, number>();
        notes.forEach(n => n.tags.forEach(t => tagCountMap.set(t, (tagCountMap.get(t) ?? 0) + 1)));

        const tagDistribution = Array.from(tagCountMap.entries())
          .map(([name, count]) => {
            const tagDef = tags.find(t => t.name === name);
            return {
              name,
              count,
              color: resolveColor(tagDef?.color ?? 'primary'),
              icon: tagDef?.icon ?? 'label',
            };
          })
          .sort((a, b) => b.count - a.count);

        setDerived({
          streak: rawStats.streak,
          longestStreak: rawStats.longestStreak,
          weeklyGoalHours: rawStats.weeklyGoalHours,
          sessions: rawStats.sessions,
          totalNotes: notes.length,
          spacedNotes,
          oneOffNotes,
          overdueNotes,
          avgEaseFactor,
          totalEvents: reviewEvents.length,
          completedEvents,
          tagDistribution,
        });
      } catch (e) {
        console.error('Error loading stats:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [tags]);

  // ── Derived computations ─────────────────────────────────────────────────────
  const getTotalStudyHours = () => {
    if (!derived) return 0;
    return Math.round((derived.sessions.reduce((a, s) => a + s.durationMinutes, 0) / 60) * 10) / 10;
  };

  const getWeeklyPercent = () => {
    if (!derived) return 0;
    const todayDate = new Date();
    const weekStart = new Date(todayDate);
    weekStart.setDate(todayDate.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekMins = derived.sessions
      .filter(s => new Date(s.date) >= weekStart)
      .reduce((a, s) => a + s.durationMinutes, 0);
    return Math.min(Math.round((weekMins / 60 / derived.weeklyGoalHours) * 100), 100);
  };

  const getCompletionRate = () => {
    if (!derived || derived.totalEvents === 0) return 0;
    return Math.round((derived.completedEvents / derived.totalEvents) * 100);
  };

  const getEaseLabel = (ef: number) => {
    if (ef >= 2.6) return { label: 'Easy', color: '#49654d' };
    if (ef >= 2.3) return { label: 'Medium', color: '#3c5aaa' };
    return { label: 'Hard', color: '#ba1a1a' };
  };

  // ── Consistency heatmap ──────────────────────────────────────────────────────
  const renderConsistencyMap = () => {
    if (!derived) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 83);

    const dateMap = new Map<string, number>();
    derived.sessions.forEach(s => dateMap.set(s.date, s.durationMinutes));

    return Array.from({ length: 12 }, (_, w) => (
      <div key={`week-${w}`} className="flex flex-col gap-1.5">
        {Array.from({ length: 7 }, (_, d) => {
          const cellDate = new Date(startDate);
          cellDate.setDate(startDate.getDate() + w * 7 + d);
          cellDate.setHours(0, 0, 0, 0);

          const dateStr = cellDate.toLocaleDateString('en-CA');
          const mins = dateMap.get(dateStr) ?? 0;
          const isFuture = cellDate > today;

          let bg = 'bg-slate-100';
          let opacity = 1;
          if (!isFuture && mins > 0) {
            if (mins < 30) bg = 'bg-secondary-fixed opacity-60';
            else if (mins < 60) bg = 'bg-secondary-fixed-dim';
            else bg = 'bg-secondary';
          }
          if (isFuture) bg = 'bg-transparent border border-slate-200';

          const label = isFuture
            ? 'Future'
            : `${cellDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${mins} min`;

          return (
            <div
              key={`day-${w}-${d}`}
              title={label}
              onClick={() => !isFuture && mins > 0 && showToast(label + ' studied', 'info')}
              className={`w-3.5 h-3.5 rounded-[3px] transition-transform hover:scale-125 cursor-pointer ${bg}`}
            />
          );
        })}
      </div>
    ));
  };

  if (loading || !derived) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const weeklyPercent = getWeeklyPercent();
  const completionRate = getCompletionRate();
  const easeMeta = getEaseLabel(derived.avgEaseFactor);
  const strokeDash = 314.159;
  const weeklyOffset = strokeDash - (strokeDash * weeklyPercent) / 100;
  const completionOffset = strokeDash - (strokeDash * completionRate) / 100;

  // Tag bar max for scaling
  const maxTagCount = derived.tagDistribution[0]?.count ?? 1;

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 animate-fade-in">
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <div className="mb-8">
        <h2 className="font-headline-xl text-3xl font-black text-on-surface font-epilogue">Analytics</h2>
        <p className="text-on-surface-variant mt-1 text-sm">Your learning progress, visualized in real time.</p>
      </div>

      {/* ── Row 1: Streak + Focus Ring + Completion Ring ─────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-5">

        {/* Streak Card */}
        <div className="md:col-span-5 bg-white rounded-[2rem] p-8 shadow-soft border border-slate-100 relative overflow-hidden flex flex-col justify-between min-h-[220px] group">
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-tertiary-fixed rounded-full mix-blend-multiply blur-[50px] opacity-40 pointer-events-none group-hover:scale-110 transition-transform duration-700" />
          <div className="absolute right-4 top-4 w-32 h-32 bg-primary-fixed/30 rounded-full mix-blend-multiply blur-[30px] opacity-50 pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-tertiary icon-fill text-xl">local_fire_department</span>
              <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Daily Streak</h3>
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-8xl font-black tracking-tighter leading-none text-tertiary font-epilogue">{derived.streak}</span>
              <span className="text-lg font-semibold text-on-surface-variant">days</span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">Best: <strong>{derived.longestStreak}</strong> days</p>
          </div>
          <div className="relative z-10 mt-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-secondary-fixed/50 backdrop-blur-sm rounded-full text-on-secondary-fixed border border-secondary-fixed text-xs font-semibold">
              <span className="material-symbols-outlined text-secondary text-base icon-fill">emoji_events</span>
              {derived.streak >= 7 ? '🔥 On fire! Keep it up!' : derived.streak >= 3 ? 'Great consistency!' : 'Start your streak today!'}
            </div>
            <p className="text-[10px] text-on-surface-variant/60 mt-3 leading-relaxed">
              <strong>What this means:</strong> How many consecutive days you've logged a study session. Missing one day resets the streak — log even 5 minutes to keep it alive.
            </p>
          </div>
        </div>

        {/* Weekly Focus Ring */}
        <div className="md:col-span-3 bg-white rounded-[2rem] p-6 shadow-soft border border-slate-100 flex flex-col items-center justify-between min-h-[220px]">
          <div className="w-full">
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-outlined text-primary text-xl">target</span>
              <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Weekly Goal</h3>
            </div>
          </div>
          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" fill="transparent" stroke="#f1f5f9" strokeWidth="12" />
              <circle
                cx="60" cy="60" r="50" fill="transparent"
                stroke="#3c5aaa" strokeWidth="12"
                strokeDasharray={strokeDash}
                strokeDashoffset={weeklyOffset}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out drop-shadow-sm"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-2xl font-black text-primary font-epilogue">{weeklyPercent}%</span>
              <span className="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold">Weekly</span>
            </div>
          </div>
          <p className="text-[10px] text-on-surface-variant text-center leading-relaxed mt-2">
            <strong>{getTotalStudyHours()}h</strong> total logged. Goal: <strong>{derived.weeklyGoalHours}h/week</strong>.<br/>
            <span className="text-on-surface-variant/70 mt-1 block">Progress toward your self-set weekly study hour target.</span>
          </p>
        </div>

        {/* Completion Rate Ring */}
        <div className="md:col-span-4 bg-white rounded-[2rem] p-6 shadow-soft border border-slate-100 flex flex-col justify-between min-h-[220px]">
          <div className="flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-secondary text-xl">task_alt</span>
            <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Review Completion</h3>
          </div>
          <div className="flex items-center gap-6">
            <div className="relative w-28 h-28 flex-shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="50" fill="transparent" stroke="#f1f5f9" strokeWidth="12" />
                <circle
                  cx="60" cy="60" r="50" fill="transparent"
                  stroke="#49654d" strokeWidth="12"
                  strokeDasharray={strokeDash}
                  strokeDashoffset={completionOffset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out drop-shadow-sm"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-xl font-black text-secondary font-epilogue">{completionRate}%</span>
                <span className="text-[9px] text-on-surface-variant uppercase tracking-wider font-bold">Done</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs">
                <div className="w-2.5 h-2.5 rounded-full bg-secondary flex-shrink-0" />
                <span className="text-on-surface font-semibold">{derived.completedEvents} completed</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-200 flex-shrink-0" />
                <span className="text-on-surface-variant">{derived.totalEvents - derived.completedEvents} remaining</span>
              </div>
              <p className="text-[10px] text-on-surface-variant/70 mt-1 leading-relaxed">
                % of scheduled review events you've marked as done. Higher = better review discipline.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Row 2: Note Breakdown + Ease Factor + Overdue ────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-5">

        {/* Note Type Breakdown */}
        <div className="md:col-span-4 bg-white rounded-[2rem] p-6 shadow-soft border border-slate-100 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-xl">notes</span>
            <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Your Library</h3>
          </div>

          <div className="flex flex-col gap-3">
            {/* Total */}
            <div className="flex items-center justify-between bg-primary/5 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-base icon-fill">library_books</span>
                <span className="text-sm font-semibold text-on-surface">Total Notes</span>
              </div>
              <span className="text-2xl font-black text-primary font-epilogue">{derived.totalNotes}</span>
            </div>

            {/* Spaced */}
            <div className="flex items-center justify-between bg-secondary/5 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-base icon-fill">sync</span>
                <div>
                  <p className="text-sm font-semibold text-on-surface">Spaced Repetition</p>
                  <p className="text-[10px] text-on-surface-variant/70">SM-2 algorithm, multiple reviews</p>
                </div>
              </div>
              <span className="text-2xl font-black text-secondary font-epilogue">{derived.spacedNotes}</span>
            </div>

            {/* One-off */}
            <div className="flex items-center justify-between bg-tertiary/5 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-tertiary text-base icon-fill">sticky_note_2</span>
                <div>
                  <p className="text-sm font-semibold text-on-surface">One-off Reviews</p>
                  <p className="text-[10px] text-on-surface-variant/70">Single scheduled review date</p>
                </div>
              </div>
              <span className="text-2xl font-black text-tertiary font-epilogue">{derived.oneOffNotes}</span>
            </div>
          </div>
        </div>

        {/* Ease Factor */}
        <div className="md:col-span-4 bg-white rounded-[2rem] p-6 shadow-soft border border-slate-100 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-xl" style={{ color: easeMeta.color }}>psychology</span>
            <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Memory Ease Factor</h3>
          </div>

          <div className="flex flex-col items-center justify-center flex-grow gap-3 py-2">
            <div
              className="text-6xl font-black tracking-tighter font-epilogue leading-none"
              style={{ color: easeMeta.color }}
            >
              {derived.avgEaseFactor.toFixed(2)}
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
              style={{ backgroundColor: `${easeMeta.color}20`, color: easeMeta.color }}
            >
              {easeMeta.label} on average
            </span>

            {/* EF bar scale */}
            <div className="w-full mt-2">
              <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                {/* gradient track: 1.3 → 2.5 → 3.0 */}
                <div className="absolute inset-0 bg-gradient-to-r from-red-300 via-blue-400 to-green-400 rounded-full opacity-40" />
                <div
                  className="absolute top-0 left-0 h-2 rounded-full transition-all duration-1000"
                  style={{
                    width: `${Math.min(((derived.avgEaseFactor - 1.3) / (3.0 - 1.3)) * 100, 100)}%`,
                    backgroundColor: easeMeta.color,
                  }}
                />
              </div>
              <div className="flex justify-between text-[9px] text-slate-400 mt-1 font-semibold">
                <span>Hard (1.3)</span>
                <span>Default (2.5)</span>
                <span>Easy (3.0)</span>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-on-surface-variant/70 leading-relaxed">
            <strong>Ease Factor (EF)</strong> is the SM-2 algorithm's measure of how easily you recall a note. EF starts at 2.5. Low scores mean you're finding the material hard; high scores mean it's feeling natural. Reviewing consistently keeps this healthy.
          </p>
        </div>

        {/* Overdue + Quick Stats */}
        <div className="md:col-span-4 bg-white rounded-[2rem] p-6 shadow-soft border border-slate-100 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-xl">warning</span>
            <h3 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider">Review Health</h3>
          </div>

          {/* Overdue */}
          <div className={`flex items-center justify-between rounded-xl px-4 py-3 ${derived.overdueNotes > 0 ? 'bg-error/10' : 'bg-secondary/5'}`}>
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined text-base icon-fill ${derived.overdueNotes > 0 ? 'text-error' : 'text-secondary'}`}>
                {derived.overdueNotes > 0 ? 'schedule' : 'check_circle'}
              </span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Overdue Reviews</p>
                <p className="text-[10px] text-on-surface-variant/70">Past their review date</p>
              </div>
            </div>
            <span className={`text-2xl font-black font-epilogue ${derived.overdueNotes > 0 ? 'text-error' : 'text-secondary'}`}>
              {derived.overdueNotes}
            </span>
          </div>

          <div className="flex flex-col gap-2 text-[10px] text-on-surface-variant/70 leading-relaxed">
            <p>
              <strong className="text-on-surface-variant">Overdue</strong> means the note's next review date has passed without you reviewing it. The SM-2 algorithm's effectiveness degrades if reviews are skipped — try to clear overdue notes quickly.
            </p>
            <div className="h-px bg-slate-100 my-1" />
            <div className="flex justify-between items-center">
              <span className="font-semibold text-on-surface-variant">On-time review rate</span>
              <span className="font-black text-sm text-primary">
                {derived.totalNotes > 0 ? Math.round(((derived.totalNotes - derived.overdueNotes) / derived.totalNotes) * 100) : 100}%
              </span>
            </div>
            <p>% of your notes that are still on schedule and not overdue.</p>
          </div>
        </div>
      </div>

      {/* ── Row 3: Tag Distribution ───────────────────────────────────────── */}
      {derived.tagDistribution.length > 0 && (
        <div className="bg-white rounded-[2rem] p-8 shadow-soft border border-slate-100 mb-5">
          <div className="flex items-center gap-2 mb-6">
            <span className="material-symbols-outlined text-primary text-xl">donut_small</span>
            <div>
              <h3 className="font-bold text-base text-on-surface font-epilogue">Subject Distribution</h3>
              <p className="text-[10px] text-on-surface-variant mt-0.5">How your notes are spread across subjects. A good learner keeps subjects balanced.</p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {derived.tagDistribution.map(tag => {
              const pct = Math.round((tag.count / derived.totalNotes) * 100);
              const rgb = hexToRgb(tag.color);
              return (
                <div key={tag.name} className="flex items-center gap-4">
                  <div className="flex items-center gap-2 w-28 flex-shrink-0">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `rgba(${rgb}, 0.15)` }}>
                      <span className="material-symbols-outlined text-sm icon-fill" style={{ color: tag.color }}>{tag.icon}</span>
                    </div>
                    <span className="text-xs font-semibold text-on-surface truncate">{tag.name}</span>
                  </div>
                  <div className="flex-grow h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${pct}%`, backgroundColor: tag.color }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 w-16 flex-shrink-0 justify-end">
                    <span className="text-xs font-black" style={{ color: tag.color }}>{tag.count}</span>
                    <span className="text-[10px] text-on-surface-variant font-semibold">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Row 4: Consistency Heatmap ────────────────────────────────────── */}
      <div className="bg-white rounded-[2rem] p-8 shadow-soft border border-slate-100">
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
          <div>
            <h3 className="font-bold text-base text-on-surface font-epilogue flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-xl">grid_view</span>
              Consistency Map
            </h3>
            <p className="text-[10px] text-on-surface-variant mt-1">Your study activity over the last 12 weeks. Each square = one day. Darker = more minutes studied.</p>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-on-surface-variant font-bold">
            <span>Less</span>
            <div className="w-3 h-3 rounded-[3px] bg-slate-100" />
            <div className="w-3 h-3 rounded-[3px] bg-secondary-fixed opacity-60" />
            <div className="w-3 h-3 rounded-[3px] bg-secondary-fixed-dim" />
            <div className="w-3 h-3 rounded-[3px] bg-secondary" />
            <span>More</span>
          </div>
        </div>

        {/* Month labels */}
        <div className="flex gap-1 mb-2 overflow-x-auto no-scrollbar">
          {Array.from({ length: 12 }, (_, w) => {
            const d = new Date();
            d.setDate(d.getDate() - 83 + w * 7);
            return (
              <div key={w} className="w-3.5 flex-shrink-0 text-[8px] text-slate-400 font-bold text-center" style={{ marginLeft: w === 0 ? 0 : undefined }}>
                {w === 0 || d.getDate() <= 7 ? d.toLocaleDateString(undefined, { month: 'short' }) : ''}
              </div>
            );
          })}
        </div>

        <div className="flex gap-1 overflow-x-auto no-scrollbar pb-2">
          {renderConsistencyMap()}
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-[10px] text-on-surface-variant border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-slate-100" />
            <span><strong>Empty</strong> — No session logged</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-secondary-fixed opacity-60" />
            <span><strong>Light</strong> — &lt;30 min</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-secondary-fixed-dim" />
            <span><strong>Medium</strong> — 30–60 min</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-secondary" />
            <span><strong>Deep</strong> — 60+ min</span>
          </div>
        </div>
      </div>
    </div>
  );
}
