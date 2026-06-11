'use client';

import React, { useState, useEffect } from 'react';
import { db, UserRoutine, SpecialFreeTime, StudyStats } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';
import { recalculateAllFutureEvents } from '@/utils/scheduler';

export default function TimeManagerPage() {
  const { showToast } = useAppShell();
  const [activeTab, setActiveTab] = useState<'routines' | 'one-offs'>('routines');
  const [loading, setLoading] = useState(true);

  // Data states
  const [routines, setRoutines] = useState<UserRoutine[]>([]);
  const [specials, setSpecials] = useState<SpecialFreeTime[]>([]);
  const [stats, setStats] = useState<StudyStats | null>(null);

  // Form states
  const [isRoutineModalOpen, setIsRoutineModalOpen] = useState(false);
  const [isSpecialModalOpen, setIsSpecialModalOpen] = useState(false);

  // Active item for edit (null means creating new)
  const [editingRoutine, setEditingRoutine] = useState<UserRoutine | null>(null);
  const [editingSpecial, setEditingSpecial] = useState<SpecialFreeTime | null>(null);

  // Routine Form Fields
  const [routineLabel, setRoutineLabel] = useState('');
  const [routineDay, setRoutineDay] = useState<UserRoutine['dayOfWeek']>('Every Day');
  const [routineStart, setRoutineStart] = useState('08:00');
  const [routineEnd, setRoutineEnd] = useState('09:00');

  // Special Slot Form Fields
  const [specialLabel, setSpecialLabel] = useState('');
  const [specialDate, setSpecialDate] = useState('');
  const [specialStart, setSpecialStart] = useState('14:00');
  const [specialEnd, setSpecialEnd] = useState('17:00');

  // Load all data on mount
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const allRoutines = await db.routines.getAll();
      const allSpecials = await db.specialFreeTimes.getAll();
      const currentStats = await db.stats.get();
      setRoutines(allRoutines);
      setSpecials(allSpecials);
      setStats(currentStats);
    } catch (e) {
      console.error('Error loading time manager data:', e);
      showToast('Failed to load routines', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to calculate total weekly study capacity
  const calculateWeeklyCapacity = (routineList: UserRoutine[]) => {
    let totalCapacity = 0;
    routineList.forEach((r) => {
      const [sh, sm] = r.startTime.split(':').map(Number);
      const [eh, em] = r.endTime.split(':').map(Number);
      const duration = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (duration <= 0) return;

      let multiplier = 1;
      if (r.dayOfWeek === 'Every Day') multiplier = 7;
      else if (r.dayOfWeek === 'Weekdays') multiplier = 5;
      else if (r.dayOfWeek === 'Weekends') multiplier = 2;
      else if (r.dayOfWeek === 'Mondays & Wednesdays') multiplier = 2;
      else if (r.dayOfWeek === 'Tuesdays & Thursdays') multiplier = 2;

      totalCapacity += duration * multiplier;
    });
    return Math.round(totalCapacity * 10) / 10;
  };

  const syncGoalToStats = async (newRoutines: UserRoutine[]) => {
    const weeklyGoal = calculateWeeklyCapacity(newRoutines);
    try {
      const currentStats = stats || await db.stats.get();
      const updated = {
        ...currentStats,
        weeklyGoalHours: weeklyGoal > 0 ? weeklyGoal : 20, // default back to 20 if 0
      };
      await db.stats.save(updated);
      setStats(updated);
    } catch (e) {
      console.error('Error updating stats goal:', e);
    }
  };

  // Helpers to format displays
  const formatTime12 = (time24: string) => {
    const [hStr, mStr] = time24.split(':');
    const h = Number(hStr);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH}:${mStr} ${ampm}`;
  };

  const getDurationHours = (start: string, end: string) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalMinutes = (eh * 60 + em) - (sh * 60 + sm);
    if (totalMinutes <= 0) return 0;
    return Math.round((totalMinutes / 60) * 10) / 10;
  };

  const openAddRoutine = () => {
    setEditingRoutine(null);
    setRoutineLabel('');
    setRoutineDay('Every Day');
    setRoutineStart('08:00');
    setRoutineEnd('09:00');
    setIsRoutineModalOpen(true);
  };

  const openEditRoutine = (routine: UserRoutine) => {
    setEditingRoutine(routine);
    setRoutineLabel(routine.label);
    setRoutineDay(routine.dayOfWeek);
    setRoutineStart(routine.startTime);
    setRoutineEnd(routine.endTime);
    setIsRoutineModalOpen(true);
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validations
    if (!routineLabel.trim()) {
      showToast('Please enter a routine label', 'error');
      return;
    }

    const [sh, sm] = routineStart.split(':').map(Number);
    const [eh, em] = routineEnd.split(':').map(Number);
    if (eh * 60 + em <= sh * 60 + sm) {
      showToast('End time must be after start time', 'error');
      return;
    }

    const newRoutine: UserRoutine = {
      id: editingRoutine?.id || `routine-${Date.now()}`,
      label: routineLabel.trim(),
      dayOfWeek: routineDay,
      startTime: routineStart,
      endTime: routineEnd,
      created_at: editingRoutine?.created_at || new Date().toISOString(),
    };

    try {
      await db.routines.save(newRoutine);
      const updatedRoutines = editingRoutine
        ? routines.map((r) => (r.id === newRoutine.id ? newRoutine : r))
        : [...routines, newRoutine];

      setRoutines(updatedRoutines);
      setIsRoutineModalOpen(false);
      showToast(editingRoutine ? 'Routine updated' : 'Routine added', 'success');
      // Auto sync calculated capacity with weekly stats goal
      await syncGoalToStats(updatedRoutines);
      
      // Recalculate schedules based on new routines
      showToast('Recalculating schedules...', 'info');
      await recalculateAllFutureEvents();
      showToast('Schedules updated!', 'success');
    } catch (e) {
      showToast('Failed to save routine', 'error');
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    if (!confirm('Are you sure you want to delete this routine?')) return;
    try {
      await db.routines.delete(id);
      const updatedRoutines = routines.filter((r) => r.id !== id);
      setRoutines(updatedRoutines);
      showToast('Routine deleted', 'success');
      await syncGoalToStats(updatedRoutines);
      
      showToast('Recalculating schedules...', 'info');
      await recalculateAllFutureEvents();
      showToast('Schedules updated!', 'success');
    } catch (e) {
      showToast('Failed to delete routine', 'error');
    }
  };

  const openAddSpecial = () => {
    setEditingSpecial(null);
    setSpecialLabel('');
    setSpecialDate(new Date().toLocaleDateString('en-CA'));
    setSpecialStart('14:00');
    setSpecialEnd('17:00');
    setIsSpecialModalOpen(true);
  };

  const openEditSpecial = (special: SpecialFreeTime) => {
    setEditingSpecial(special);
    setSpecialLabel(special.label);
    setSpecialDate(special.date);
    setSpecialStart(special.startTime);
    setSpecialEnd(special.endTime);
    setIsSpecialModalOpen(true);
  };

  const handleSaveSpecial = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!specialLabel.trim()) {
      showToast('Please enter a label', 'error');
      return;
    }
    if (!specialDate) {
      showToast('Please select a date', 'error');
      return;
    }

    const [sh, sm] = specialStart.split(':').map(Number);
    const [eh, em] = specialEnd.split(':').map(Number);
    if (eh * 60 + em <= sh * 60 + sm) {
      showToast('End time must be after start time', 'error');
      return;
    }

    const newSpecial: SpecialFreeTime = {
      id: editingSpecial?.id || `special-${Date.now()}`,
      label: specialLabel.trim(),
      date: specialDate,
      startTime: specialStart,
      endTime: specialEnd,
      created_at: editingSpecial?.created_at || new Date().toISOString(),
    };

    try {
      await db.specialFreeTimes.save(newSpecial);
      const updatedSpecials = editingSpecial
        ? specials.map((s) => (s.id === newSpecial.id ? newSpecial : s))
        : [...specials, newSpecial];

      setSpecials(updatedSpecials);
      setIsSpecialModalOpen(false);
      showToast(editingSpecial ? 'Special slot updated' : 'Special slot added', 'success');
      
      showToast('Recalculating schedules...', 'info');
      await recalculateAllFutureEvents();
      showToast('Schedules updated!', 'success');
    } catch (e) {
      showToast('Failed to save special slot', 'error');
    }
  };

  const handleDeleteSpecial = async (id: string) => {
    if (!confirm('Are you sure you want to delete this slot?')) return;
    try {
      await db.specialFreeTimes.delete(id);
      setSpecials(specials.filter((s) => s.id !== id));
      showToast('Special slot deleted', 'success');
      
      showToast('Recalculating schedules...', 'info');
      await recalculateAllFutureEvents();
      showToast('Schedules updated!', 'success');
    } catch (e) {
      showToast('Failed to delete slot', 'error');
    }
  };

  const weeklyCapacity = calculateWeeklyCapacity(routines);

  return (
    <div className="max-w-[600px] mx-auto px-6 py-8 flex flex-col gap-6 animate-fade-in">
      {/* Page Header */}
      <div>
        <h2 className="font-headline-lg text-2xl font-bold text-primary font-epilogue">Time Manager</h2>
        <p className="font-body-md text-sm text-on-surface-variant mt-1">
          Manage your study routines and calculate your weekly capacity.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          {/* Goal Capacity Summary Card */}
          <div className="bg-gradient-to-br from-primary-container/20 to-primary-container/5 rounded-3xl p-6 shadow-soft border border-primary-container/20 flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <span className="font-label-sm text-primary uppercase tracking-wider text-xs font-semibold">
                Weekly Study Capacity
              </span>
              <h3 className="font-headline-md text-2xl font-bold text-on-primary-container font-epilogue">
                {weeklyCapacity} hours/week
              </h3>
              <p className="text-xs text-on-surface-variant opacity-80">
                Calculated from your weekly routines. Updates your Sidebar Goal.
              </p>
            </div>
            {/* Circular Progress Visual Indicator */}
            <div className="relative w-16 h-16 flex items-center justify-center bg-white dark:bg-slate-900 rounded-full shadow-sm">
              <svg className="w-12 h-12 -rotate-90">
                <circle className="text-slate-100 dark:text-slate-800" cx="24" cy="24" fill="transparent" r="20" stroke="currentColor" strokeWidth="4"></circle>
                <circle
                  className="text-primary"
                  cx="24"
                  cy="24"
                  fill="transparent"
                  r="20"
                  stroke="currentColor"
                  strokeDasharray="125"
                  strokeDashoffset={Math.max(0, 125 - Math.min(125, (weeklyCapacity / 40) * 125))}
                  strokeWidth="4"
                ></circle>
              </svg>
              <span className="absolute text-[10px] font-bold text-primary">
                {Math.round(Math.min(100, (weeklyCapacity / 40) * 100))}%
              </span>
            </div>
          </div>

          {/* Tab Bar */}
          <div className="flex bg-surface-container rounded-2xl p-1 gap-1 border border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setActiveTab('routines')}
              className={`flex-1 py-3 text-center font-label-md text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === 'routines'
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Weekly Routines
            </button>
            <button
              onClick={() => setActiveTab('one-offs')}
              className={`flex-1 py-3 text-center font-label-md text-sm font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === 'one-offs'
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              One-off Free Time
            </button>
          </div>

          {/* Tab Contents */}
          {activeTab === 'routines' ? (
            <div className="flex flex-col gap-4">
              <div className="flex justify-between items-center px-1">
                <span className="font-label-md text-xs text-on-surface-variant font-semibold">
                  {routines.length} Recurring {routines.length === 1 ? 'Routine' : 'Routines'}
                </span>
              </div>

              {routines.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-dashed border-outline-variant shadow-soft flex flex-col items-center justify-center gap-3">
                  <span className="material-symbols-outlined text-4xl text-outline-variant">alarm</span>
                  <div>
                    <h4 className="font-headline-md text-base font-semibold text-on-surface">No routines set</h4>
                    <p className="text-on-surface-variant text-xs mt-1">Set recurring weekly free times to build your study plan.</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {routines.map((r) => (
                    <div
                      key={r.id}
                      className="bg-surface-container-lowest hover:bg-slate-50/50 dark:hover:bg-slate-800/20 rounded-2xl p-5 border border-slate-100 dark:border-slate-800 shadow-soft flex items-center justify-between group transition-all"
                    >
                      <div className="flex flex-col gap-1.5">
                        <span className="font-headline-md text-base font-bold text-on-surface font-epilogue">
                          {r.label}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
                          <span className="bg-primary/5 text-primary px-2.5 py-0.5 rounded-full font-semibold">
                            {r.dayOfWeek}
                          </span>
                          <span>•</span>
                          <span>
                            {formatTime12(r.startTime)} - {formatTime12(r.endTime)}
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-slate-500">
                            ({getDurationHours(r.startTime, r.endTime)}h)
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEditRoutine(r)}
                          className="p-2 text-slate-400 hover:text-primary rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          aria-label="Edit Routine"
                        >
                          <span className="material-symbols-outlined text-base">edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteRoutine(r.id)}
                          className="p-2 text-slate-400 hover:text-error rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          aria-label="Delete Routine"
                        >
                          <span className="material-symbols-outlined text-base">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={openAddRoutine}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border border-dashed border-primary/40 text-primary font-label-md font-bold hover:bg-primary/5 transition-colors cursor-pointer active:scale-[0.99]"
              >
                <span className="material-symbols-outlined text-base">add</span>
                Add Weekly Routine
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex justify-between items-center px-1">
                <span className="font-label-md text-xs text-on-surface-variant font-semibold">
                  {specials.length} One-off {specials.length === 1 ? 'Slot' : 'Slots'} logged
                </span>
              </div>

              {specials.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-dashed border-outline-variant shadow-soft flex flex-col items-center justify-center gap-3">
                  <span className="material-symbols-outlined text-4xl text-outline-variant">schedule</span>
                  <div>
                    <h4 className="font-headline-md text-base font-semibold text-on-surface">No single slots</h4>
                    <p className="text-on-surface-variant text-xs mt-1">Log one-off free times that don't repeat weekly.</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {specials.map((s) => (
                    <div
                      key={s.id}
                      className="bg-surface-container-lowest hover:bg-slate-50/50 dark:hover:bg-slate-800/20 rounded-2xl p-5 border border-slate-100 dark:border-slate-800 shadow-soft flex items-center justify-between group transition-all"
                    >
                      <div className="flex flex-col gap-1.5">
                        <span className="font-headline-md text-base font-bold text-on-surface font-epilogue">
                          {s.label}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
                          <span className="bg-secondary/5 text-secondary px-2.5 py-0.5 rounded-full font-semibold">
                            {new Date(s.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          <span>•</span>
                          <span>
                            {formatTime12(s.startTime)} - {formatTime12(s.endTime)}
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-slate-500">
                            ({getDurationHours(s.startTime, s.endTime)}h)
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEditSpecial(s)}
                          className="p-2 text-slate-400 hover:text-primary rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          aria-label="Edit Slot"
                        >
                          <span className="material-symbols-outlined text-base">edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteSpecial(s.id)}
                          className="p-2 text-slate-400 hover:text-error rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          aria-label="Delete Slot"
                        >
                          <span className="material-symbols-outlined text-base">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={openAddSpecial}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border border-dashed border-primary/40 text-primary font-label-md font-bold hover:bg-primary/5 transition-colors cursor-pointer active:scale-[0.99]"
              >
                <span className="material-symbols-outlined text-base">add</span>
                Add Special Slot
              </button>
            </div>
          )}
        </>
      )}

      {/* Routine Form Modal Overlay */}
      {isRoutineModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md p-6 shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col gap-5">
            <div>
              <h3 className="font-headline-md text-lg font-bold text-on-surface font-epilogue">
                {editingRoutine ? 'Edit Weekly Routine' : 'Add Weekly Routine'}
              </h3>
              <p className="text-xs text-on-surface-variant">Log a repeating weekly study slot.</p>
            </div>

            <form onSubmit={handleSaveRoutine} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                  Routine Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Morning Focus, Evening Grind"
                  value={routineLabel}
                  onChange={(e) => setRoutineLabel(e.target.value)}
                  className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none focus:ring-1 focus:ring-primary border-0"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                  Day of Week
                </label>
                <select
                  value={routineDay}
                  onChange={(e) => setRoutineDay(e.target.value as any)}
                  className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                >
                  <option value="Every Day">Every Day</option>
                  <option value="Weekdays">Weekdays (Mon-Fri)</option>
                  <option value="Weekends">Weekends (Sat-Sun)</option>
                  <option value="Mondays & Wednesdays">Mondays & Wednesdays</option>
                  <option value="Tuesdays & Thursdays">Tuesdays & Thursdays</option>
                  <option value="Monday">Monday</option>
                  <option value="Tuesday">Tuesday</option>
                  <option value="Wednesday">Wednesday</option>
                  <option value="Thursday">Thursday</option>
                  <option value="Friday">Friday</option>
                  <option value="Saturday">Saturday</option>
                  <option value="Sunday">Sunday</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={routineStart}
                    onChange={(e) => setRoutineStart(e.target.value)}
                    className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={routineEnd}
                    onChange={(e) => setRoutineEnd(e.target.value)}
                    className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsRoutineModalOpen(false)}
                  className="px-5 py-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-on-surface-variant text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/95 text-sm font-semibold shadow-sm cursor-pointer"
                >
                  Save Routine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Special Slot Form Modal Overlay */}
      {isSpecialModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md p-6 shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col gap-5">
            <div>
              <h3 className="font-headline-md text-lg font-bold text-on-surface font-epilogue">
                {editingSpecial ? 'Edit Special Slot' : 'Add Special Slot'}
              </h3>
              <p className="text-xs text-on-surface-variant">Log a single non-recurring study slot.</p>
            </div>

            <form onSubmit={handleSaveSpecial} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                  Slot Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Weekend Sprint, Holiday Extra Study"
                  value={specialLabel}
                  onChange={(e) => setSpecialLabel(e.target.value)}
                  className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none focus:ring-1 focus:ring-primary border-0"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                  Date
                </label>
                <input
                  type="date"
                  value={specialDate}
                  onChange={(e) => setSpecialDate(e.target.value)}
                  className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={specialStart}
                    onChange={(e) => setSpecialStart(e.target.value)}
                    className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-xs font-semibold text-on-surface-variant pl-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={specialEnd}
                    onChange={(e) => setSpecialEnd(e.target.value)}
                    className="px-4 py-3 bg-surface-container text-on-surface text-sm rounded-xl outline-none border-0"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsSpecialModalOpen(false)}
                  className="px-5 py-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-on-surface-variant text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary/95 text-sm font-semibold shadow-sm cursor-pointer"
                >
                  Save Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
