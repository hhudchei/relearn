'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, Note, CalendarEvent, Tag, UserRoutine, SpecialFreeTime, SchedulerSettings } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';
import { calculateNextReview, getPreviewMilestones, getBackwardMilestones, findBestReviewDate } from '@/utils/scheduler';

export default function CreateManualEventPage() {
  const router = useRouter();
  const { showToast, tags } = useAppShell();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [time, setTime] = useState('10:00');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Science']);
  const [description, setDescription] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const [isEditingDate, setIsEditingDate] = useState(false);
  const [isEditingTime, setIsEditingTime] = useState(false);

  // Note mechanics toggle states
  const [creationType, setCreationType] = useState<'one-off' | 'spaced'>('one-off');
  const [planningMode, setPlanningMode] = useState<'forward' | 'backward'>('forward');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [startDate, setStartDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [isEditingStartDate, setIsEditingStartDate] = useState(false);

  // Calendar states
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(new Date().getMonth());
  const [currentCalendarYear, setCurrentCalendarYear] = useState(new Date().getFullYear());
  const [milestones, setMilestones] = useState<{ date: Date, shifted: boolean, hasWarning: boolean }[]>([]);

  // Time Manager states
  const [routines, setRoutines] = useState<UserRoutine[]>([]);
  const [specials, setSpecials] = useState<SpecialFreeTime[]>([]);
  const [bookedEvents, setBookedEvents] = useState<CalendarEvent[]>([]);
  const [schedulerSettings, setSchedulerSettings] = useState<SchedulerSettings | null>(null);

  useEffect(() => {
    const loadTimeData = async () => {
      const [r, s, e, settings] = await Promise.all([
        db.routines.getAll(),
        db.specialFreeTimes.getAll(),
        db.events.getAll(),
        db.schedulerSettings.get()
      ]);
      setRoutines(r);
      setSpecials(s);
      setBookedEvents(e);
      setSchedulerSettings(settings);
    };
    loadTimeData();
  }, []);

  // Scroll and shadow state for horizontal tags selector
  const tagContainerRef = React.useRef<HTMLDivElement>(null);
  const [showLeftShadow, setShowLeftShadow] = useState(false);
  const [showRightShadow, setShowRightShadow] = useState(false);

  const checkScroll = () => {
    const container = tagContainerRef.current;
    if (container) {
      const { scrollLeft, scrollWidth, clientWidth } = container;
      setShowLeftShadow(scrollLeft > 5);
      setShowRightShadow(scrollLeft < scrollWidth - clientWidth - 5);
    }
  };

  useEffect(() => {
    const container = tagContainerRef.current;
    if (container) {
      checkScroll();
      container.addEventListener('scroll', checkScroll);
      window.addEventListener('resize', checkScroll);
      
      const timer = setTimeout(checkScroll, 150);
      return () => {
        container.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
        clearTimeout(timer);
      };
    }
  }, [tags]);

  // Update milestones preview calendar
  useEffect(() => {
    const sDate = new Date(startDate);
    let previewDates: Date[] = [];
    if (planningMode === 'backward' && deadlineDate) {
      const deadline = new Date(deadlineDate);
      if (!isNaN(deadline.getTime())) {
        previewDates = getBackwardMilestones(difficulty, deadline, sDate, schedulerSettings?.targetRetention);
      }
    } else {
      previewDates = getPreviewMilestones(difficulty, sDate, schedulerSettings?.targetRetention);
    }

    if (schedulerSettings && routines.length >= 0) {
      const adjusted = previewDates.map(d => findBestReviewDate(
        d, routines, specials, bookedEvents, 
        schedulerSettings.shiftWindowDays, 
        schedulerSettings.reviewDurationMinutes
      ));
      setMilestones(adjusted);
    } else {
      setMilestones(previewDates.map(d => ({ date: d, shifted: false, hasWarning: false })));
    }
  }, [difficulty, planningMode, deadlineDate, startDate, schedulerSettings, routines, specials, bookedEvents]);

  // Adjust calendar view to match dates
  useEffect(() => {
    if (deadlineDate) {
      const d = new Date(deadlineDate);
      if (!isNaN(d.getTime())) {
        setCurrentCalendarMonth(d.getMonth());
        setCurrentCalendarYear(d.getFullYear());
      }
    }
  }, [deadlineDate]);

  useEffect(() => {
    if (startDate) {
      const d = new Date(startDate);
      if (!isNaN(d.getTime())) {
        setCurrentCalendarMonth(d.getMonth());
        setCurrentCalendarYear(d.getFullYear());
      }
    }
  }, [startDate]);

  const handlePrevMonth = () => {
    if (currentCalendarMonth === 0) {
      setCurrentCalendarMonth(11);
      setCurrentCalendarYear((prev) => prev - 1);
    } else {
      setCurrentCalendarMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentCalendarMonth === 11) {
      setCurrentCalendarMonth(0);
      setCurrentCalendarYear((prev) => prev + 1);
    } else {
      setCurrentCalendarMonth((prev) => prev + 1);
    }
  };

  const handleToggleTag = (tagName: string) => {
    if (selectedTags.includes(tagName)) {
      setSelectedTags(selectedTags.filter((t) => t !== tagName));
    } else {
      setSelectedTags([...selectedTags, tagName]);
    }
  };

  const getTagStyleDetails = (tag: Tag, isSelected: boolean) => {
    const colorVal = tag.color;
    
    if (isSelected) {
      if (colorVal.startsWith('#')) {
        return {
          style: {
            backgroundColor: `${colorVal}26`, // 15% opacity
            color: colorVal,
            borderColor: `${colorVal}60`
          },
          className: 'border-2'
        };
      }
      
      let colorClass = 'bg-secondary-container text-on-secondary-container border-secondary/20';
      if (colorVal === 'primary') colorClass = 'bg-[#3c5aaa]/20 text-[#3c5aaa] border-[#3c5aaa]/40';
      else if (colorVal === 'secondary') colorClass = 'bg-[#49654d]/20 text-[#49654d] border-[#49654d]/40';
      else if (colorVal === 'tertiary') colorClass = 'bg-[#715c00]/20 text-[#715c00] border-[#715c00]/40';
      else if (colorVal === 'outline') colorClass = 'bg-[#747682]/20 text-[#747682] border-[#747682]/40';
      else if (colorVal === 'error') colorClass = 'bg-[#ba1a1a]/20 text-[#ba1a1a] border-[#ba1a1a]/40';
      
      return {
        className: `border-2 ${colorClass}`
      };
    }
    
    return {
      className: 'bg-surface-container-low text-on-surface-variant border-2 border-transparent hover:bg-surface-variant'
    };
  };

  const handleCreateEvent = async () => {
    if (!title.trim()) {
      showToast('Note title is required', 'error');
      return;
    }

    try {
      const noteId = `note-${Date.now()}`;
      let newNote: Note;
      let reviewEvents: CalendarEvent[] = [];

      if (creationType === 'one-off') {
        // One-off review note (Single Event)
        newNote = {
          id: noteId,
          title,
          subtitle: 'Created via Create menu (One-off)',
          content: description ? `<p>${description.replace(/\n/g, '<br />')}</p>` : '<p></p>',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          tags: selectedTags,
          difficulty: 'medium',
          repetitions: 1,
          easeFactor: 2.5,
          previousInterval: 1,
          next_review_date: date,
          is_deleted: false,
          deleted_at: null,
          scheduling_type: 'one-off'
        };

        const newEvent: CalendarEvent = {
          id: `event-note-${noteId}-0`,
          title: `${title} Review 1`,
          type: 'review',
          date,
          time,
          tags: selectedTags,
          description: `Spaced repetition review 1 for: ${title}`,
          note_id: noteId,
          created_at: new Date().toISOString(),
          completed: false
        };
        reviewEvents.push(newEvent);
      } else {
        // Spaced Repetition Note (SM-2 milestones)
        let nextReviewDate = '';
        let reps = 0;
        let ef = 2.5;
        let prevInt = 0;
        const sDate = new Date(startDate);

        if (planningMode === 'backward' && deadlineDate) {
          const deadline = new Date(deadlineDate);
          if (!isNaN(deadline.getTime())) {
            const backwardMilestones = getBackwardMilestones(difficulty, deadline, sDate, schedulerSettings?.targetRetention);
            nextReviewDate = backwardMilestones[0].toLocaleDateString('en-CA');
            reps = 1;
            ef = difficulty === 'easy' ? 2.65 : difficulty === 'hard' ? 2.3 : 2.5; // proxy for stability
            prevInt = 1;
          } else {
            showToast('Invalid deadline date, falling back to forward scheduling', 'info');
            const sched = calculateNextReview(difficulty, { repetitions: 0, easeFactor: 2.5, previousInterval: 0 }, schedulerSettings?.targetRetention);
            reps = sched.repetitions;
            ef = sched.easeFactor;
            prevInt = sched.nextInterval;
            nextReviewDate = sched.nextReviewDate.toLocaleDateString('en-CA');
          }
        } else {
          // Forward from Start Date
          const sched = calculateNextReview(difficulty, { repetitions: 0, easeFactor: 2.5, previousInterval: 0 }, schedulerSettings?.targetRetention);
          reps = sched.repetitions;
          ef = sched.easeFactor;
          prevInt = sched.nextInterval;

          const targetDate = new Date(sDate);
          targetDate.setDate(targetDate.getDate() + sched.nextInterval);
          nextReviewDate = targetDate.toLocaleDateString('en-CA');
        }

        newNote = {
          id: noteId,
          title,
          subtitle: 'Created via Create menu (Spaced Repetition)',
          content: description ? `<p>${description.replace(/\n/g, '<br />')}</p>` : '<p></p>',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          tags: selectedTags,
          difficulty,
          repetitions: reps,
          easeFactor: ef,
          previousInterval: prevInt,
          next_review_date: nextReviewDate,
          is_deleted: false,
          deleted_at: null,
          scheduling_type: 'spaced'
        };

        const isGuestMode = localStorage.getItem('relearn_storage_mode') === 'guest';
        if (isGuestMode) {
          (newNote as any).planning_mode = planningMode;
          (newNote as any).deadline_date = deadlineDate;
        }

        // Generate events for all 5 milestones
        const milestoneDates = planningMode === 'backward' && deadlineDate
          ? getBackwardMilestones(difficulty, new Date(deadlineDate), sDate, schedulerSettings?.targetRetention)
          : getPreviewMilestones(difficulty, sDate, schedulerSettings?.targetRetention);

        for (let i = 0; i < milestoneDates.length; i++) {
          let mDate = milestoneDates[i];
          let timeWarning = false;
          let timeShifted = false;
          let eventTime = '09:00';

          if (schedulerSettings) {
            const best = findBestReviewDate(
              mDate,
              routines,
              specials,
              bookedEvents,
              schedulerSettings.shiftWindowDays,
              schedulerSettings.reviewDurationMinutes,
              noteId
            );
            mDate = best.date;
            timeWarning = best.hasWarning;
            timeShifted = best.shifted;
            eventTime = best.time;
          }

          const mDateStr = mDate.toLocaleDateString('en-CA');
          const newEvent: CalendarEvent = {
            id: `event-note-${noteId}-${i}`,
            title: `${title} Review ${i + 1}`,
            type: 'review',
            date: mDateStr,
            time: eventTime,
            tags: selectedTags,
            description: `Spaced repetition review ${i + 1} for: ${title}`,
            note_id: noteId,
            created_at: new Date().toISOString(),
            completed: false,
            time_warning: timeWarning,
            time_shifted: timeShifted
          };
          reviewEvents.push(newEvent);
          bookedEvents.push(newEvent); // Update local array to prevent overlaps
        }
      }

      await db.notes.save(newNote);
      for (const event of reviewEvents) {
        await db.events.save(event);
      }

      showToast('Note created and review scheduled!', 'success');
      router.push('/schedule');
    } catch (e) {
      console.error('Error creating note:', e);
      showToast('Failed to create note', 'error');
    }
  };

  const getFormattedDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const renderCalendarDays = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sDate = new Date(startDate);
    sDate.setHours(0, 0, 0, 0);

    const firstDay = new Date(currentCalendarYear, currentCalendarMonth, 1);
    const startingDay = firstDay.getDay();
    const totalDays = new Date(currentCalendarYear, currentCalendarMonth + 1, 0).getDate();

    const cells = [];

    // Pad previous month
    for (let i = 0; i < startingDay; i++) {
      cells.push(<div key={`pad-${i}`} className="aspect-square flex items-center justify-center text-xs text-outline/25"></div>);
    }

    // Fill current month days
    for (let day = 1; day <= totalDays; day++) {
      const cellDate = new Date(currentCalendarYear, currentCalendarMonth, day);
      cellDate.setHours(0, 0, 0, 0);

      const isToday = cellDate.getTime() === today.getTime();
      const isStart = cellDate.getTime() === sDate.getTime();

      const matchedMilestone = milestones.find((m) => {
        return m.date.getDate() === cellDate.getDate() &&
               m.date.getMonth() === cellDate.getMonth() &&
               m.date.getFullYear() === cellDate.getFullYear();
      });

      const isDeadline = planningMode === 'backward' && deadlineDate &&
        cellDate.getDate() === new Date(deadlineDate).getDate() &&
        cellDate.getMonth() === new Date(deadlineDate).getMonth() &&
        cellDate.getFullYear() === new Date(deadlineDate).getFullYear();

      let dayClass = "text-on-surface-variant hover:bg-slate-100 rounded-full transition-colors";
      if (isStart) {
        dayClass = "bg-primary text-white font-bold rounded-full shadow-sm";
      } else if (isDeadline) {
        dayClass = "bg-error text-white font-bold rounded-full shadow-sm";
      } else if (matchedMilestone) {
        if (matchedMilestone.hasWarning) {
          dayClass = "border-2 border-error text-error font-bold rounded-full bg-error/10";
        } else if (matchedMilestone.shifted) {
          dayClass = "border-2 border-[#715c00] text-[#715c00] font-bold rounded-full bg-[#715c00]/10";
        } else {
          dayClass = "border-2 border-primary text-primary font-bold rounded-full bg-primary/10";
        }
      }

      const isSelectable = planningMode === 'backward' && cellDate > sDate;
      const cursorClass = isSelectable ? "cursor-pointer" : "";

      const handleDayClick = () => {
        if (isSelectable) {
          const yearStr = cellDate.getFullYear();
          const monthStr = String(cellDate.getMonth() + 1).padStart(2, '0');
          const dayStr = String(cellDate.getDate()).padStart(2, '0');
          const dateStr = `${yearStr}-${monthStr}-${dayStr}`;
          setDeadlineDate(dateStr);
          showToast(`Deadline set to ${cellDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`, 'success');
        }
      };

      cells.push(
        <div
          key={`day-${day}`}
          onClick={handleDayClick}
          className={`aspect-square flex items-center justify-center relative ${cursorClass}`}
          title={isSelectable ? "Click to set as deadline" : undefined}
        >
          <span className={`w-8 h-8 flex items-center justify-center text-xs ${dayClass}`}>
            {day}
          </span>
        </div>
      );
    }

    return cells;
  };

  return (
    <div className="max-w-[480px] mx-auto min-h-[calc(100vh-8rem)] bg-white rounded-3xl border border-slate-100 shadow-soft overflow-hidden flex flex-col relative pb-32 animate-fade-in my-4">
      {/* Form Content Scrollable area */}
      <div className="flex-grow overflow-y-auto px-6 py-6 flex flex-col gap-6">
        
        {/* Title Input Area */}
        <section className="flex flex-col gap-2">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold" htmlFor="event-title">
            Note Title
          </label>
          <input
            className="w-full bg-surface-container-low text-on-surface font-body-md text-sm rounded-xl border-none px-4 py-4 focus:ring-2 focus:ring-primary focus:bg-surface-container-highest transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] outline-none"
            id="event-title"
            placeholder="e.g. Chemistry"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </section>

        {/* Note Scheduling Toggle Switcher */}
        <section className="flex flex-col gap-3">
          <div className="flex bg-surface-container-low p-1 rounded-xl">
            <button
              onClick={() => setCreationType('one-off')}
              className={`flex-grow py-2 rounded-lg font-label-md text-xs transition-all cursor-pointer font-semibold ${
                creationType === 'one-off'
                  ? 'bg-white shadow-sm text-primary font-bold'
                  : 'text-on-surface-variant hover:bg-surface-variant/50'
              }`}
              type="button"
            >
              One-off Review
            </button>
            <button
              onClick={() => setCreationType('spaced')}
              className={`flex-grow py-2 rounded-lg font-label-md text-xs transition-all cursor-pointer font-semibold ${
                creationType === 'spaced'
                  ? 'bg-white shadow-sm text-primary font-bold'
                  : 'text-on-surface-variant hover:bg-surface-variant/50'
              }`}
              type="button"
            >
              Spaced Repetition
            </button>
          </div>
        </section>

        {/* Conditional Configuration Cards */}
        {creationType === 'one-off' ? (
          /* Date & Time Settings Card for One-off Review */
          <section className="bg-white rounded-[24px] p-5 shadow-[0_8px_20px_rgba(137,166,251,0.06)] flex flex-col gap-4 border border-surface-container">
            {/* Date Picker */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                  <span className="material-symbols-outlined icon-fill text-xl">calendar_today</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label-sm text-[10px] text-on-surface-variant font-bold">Suggested Date</span>
                  {isEditingDate ? (
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setIsEditingDate(false);
                      }}
                      onBlur={() => setIsEditingDate(false)}
                      className="text-xs border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                      autoFocus
                    />
                  ) : (
                    <span className="font-body-md text-sm text-on-surface font-semibold">{getFormattedDate(date)}</span>
                  )}
                </div>
              </div>
              {!isEditingDate && (
                <button 
                  onClick={() => setIsEditingDate(true)}
                  className="text-primary font-label-md text-xs font-semibold hover:opacity-80"
                >
                  Edit
                </button>
              )}
            </div>

            <div className="h-[1px] w-full bg-slate-100"></div>

            {/* Time Picker */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed">
                  <span className="material-symbols-outlined icon-fill text-xl">schedule</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label-sm text-[10px] text-on-surface-variant font-bold">Time</span>
                  {isEditingTime ? (
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => {
                        setTime(e.target.value);
                        setIsEditingTime(false);
                      }}
                      onBlur={() => setIsEditingTime(false)}
                      className="text-xs border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                      autoFocus
                    />
                  ) : (
                    <span className="font-body-md text-sm text-on-surface font-semibold">
                      {time} {parseInt(time.split(':')[0]) >= 12 ? 'PM' : 'AM'}
                    </span>
                  )}
                </div>
              </div>
              {!isEditingTime && (
                <button 
                  onClick={() => setIsEditingTime(true)}
                  className="text-primary font-label-md text-xs font-semibold hover:opacity-80"
                >
                  Edit
                </button>
              )}
            </div>
          </section>
        ) : (
          /* Spaced Repetition Settings Card */
          <section className="bg-white rounded-[24px] p-5 shadow-[0_8px_20px_rgba(137,166,251,0.06)] flex flex-col gap-4 border border-surface-container">
            {/* Start Date Picker */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                  <span className="material-symbols-outlined icon-fill text-xl">play_arrow</span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label-sm text-[10px] text-on-surface-variant font-bold">Start Date</span>
                  {isEditingStartDate ? (
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        setIsEditingStartDate(false);
                      }}
                      onBlur={() => setIsEditingStartDate(false)}
                      className="text-xs border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                      autoFocus
                    />
                  ) : (
                    <span className="font-body-md text-sm text-on-surface font-semibold">{getFormattedDate(startDate)}</span>
                  )}
                </div>
              </div>
              {!isEditingStartDate && (
                <button 
                  onClick={() => setIsEditingStartDate(true)}
                  className="text-primary font-label-md text-xs font-semibold hover:opacity-80"
                >
                  Edit
                </button>
              )}
            </div>

            <div className="h-[1px] w-full bg-slate-100"></div>

            {/* Planning Mode Selector */}
            <div className="flex flex-col gap-2">
              <span className="font-label-sm text-[10px] text-on-surface-variant font-bold">Planning Direction</span>
              <div className="flex bg-surface-container-low rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setPlanningMode('forward')}
                  className={`flex-grow py-1.5 rounded-md text-xs font-semibold text-center transition-all cursor-pointer ${
                    planningMode === 'forward'
                      ? 'bg-white text-on-surface shadow-sm font-bold'
                      : 'text-on-surface-variant hover:bg-surface-variant/30'
                  }`}
                >
                  Forward
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlanningMode('backward');
                    showToast('Backward planning uses final deadline to backtrack review milestones', 'info');
                  }}
                  className={`flex-grow py-1.5 rounded-md text-xs font-semibold text-center transition-all cursor-pointer ${
                    planningMode === 'backward'
                      ? 'bg-white text-on-surface shadow-sm font-bold'
                      : 'text-on-surface-variant hover:bg-surface-variant/30'
                  }`}
                >
                  Backward
                </button>
              </div>
            </div>

            {/* Final Deadline Date Picker (Backward mode only) */}
            {planningMode === 'backward' && (
              <div className="flex flex-col gap-1.5 mt-1 animate-fade-in">
                <label className="text-[10px] text-on-surface-variant font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs text-error">flag</span>
                  Final Deadline Date
                </label>
                <input
                  type="date"
                  min={new Date(new Date(startDate).getTime() + 86400000).toLocaleDateString('en-CA')}
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-container-low text-on-surface text-xs rounded-lg border border-slate-200 outline-none focus:border-primary cursor-pointer font-semibold"
                />
              </div>
            )}

            <div className="h-[1px] w-full bg-slate-100"></div>

            {/* Initial Difficulty chips */}
            <div className="flex flex-col gap-2">
              <span className="font-label-sm text-[10px] text-on-surface-variant font-bold">Initial Difficulty</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDifficulty('easy')}
                  className={`flex-1 py-2 px-1 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                    difficulty === 'easy'
                      ? 'border-2 border-secondary bg-secondary-container/20 text-on-secondary-container'
                      : 'border-slate-200 text-on-surface-variant hover:bg-slate-50'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg icon-fill text-secondary">sentiment_very_satisfied</span>
                  Easy
                </button>
                <button
                  type="button"
                  onClick={() => setDifficulty('medium')}
                  className={`flex-1 py-2 px-1 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                    difficulty === 'medium'
                      ? 'border-2 border-primary bg-primary-container/20 text-[#3c5aaa]'
                      : 'border-slate-200 text-on-surface-variant hover:bg-slate-50'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg icon-fill text-primary">sentiment_satisfied</span>
                  Medium
                </button>
                <button
                  type="button"
                  onClick={() => setDifficulty('hard')}
                  className={`flex-1 py-2 px-1 rounded-lg border text-xs font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                    difficulty === 'hard'
                      ? 'border-2 border-error bg-error-container/20 text-error'
                      : 'border-slate-200 text-on-surface-variant hover:bg-slate-50'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg icon-fill text-error">sentiment_dissatisfied</span>
                  Hard
                </button>
              </div>
            </div>

            {/* Preview Calendar */}
            <div className="mt-1 p-4 bg-primary-container/10 rounded-xl border border-primary-container/20">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-label-md text-xs font-bold text-on-primary-container flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">calendar_today</span>
                  Preview Calendar
                </h4>
                <span className="text-[9px] font-bold uppercase tracking-wider text-primary">
                  {difficulty === 'easy' ? 'Low Intensity' : difficulty === 'hard' ? 'High Intensity' : 'Medium Intensity'}
                </span>
              </div>
              <div className="bg-white/60 rounded-lg p-2.5">
                <div className="flex items-center justify-between mb-2 px-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="p-0.5 rounded-full hover:bg-slate-200 text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">chevron_left</span>
                  </button>
                  <span className="text-[11px] font-bold text-on-surface font-epilogue">
                    {new Date(currentCalendarYear, currentCalendarMonth).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="p-0.5 rounded-full hover:bg-slate-200 text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center mb-1 font-semibold text-[9px] text-outline uppercase">
                  <span>S</span>
                  <span>M</span>
                  <span>T</span>
                  <span>W</span>
                  <span>T</span>
                  <span>F</span>
                  <span>S</span>
                </div>
                
                <div className="grid grid-cols-7 gap-1">
                  {renderCalendarDays()}
                </div>
              </div>
              <p className="mt-2 text-[9px] text-center text-on-primary-container/60 font-semibold italic">
                Highlighted circles indicate your scheduled review milestones.
              </p>
            </div>
          </section>
        )}

        {/* Study Tags scroll bar */}
        <section className="flex flex-col gap-3 -mx-6 px-6">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold">Study Tags</label>
          <div className="relative">
            {/* Left Shadow Indicator */}
            {showLeftShadow && (
              <div className="absolute left-0 top-0 bottom-2 w-10 bg-gradient-to-r from-white to-transparent pointer-events-none z-10 animate-fade-in" />
            )}
            {/* Right Shadow Indicator */}
            {showRightShadow && (
              <div className="absolute right-0 top-0 bottom-2 w-10 bg-gradient-to-l from-white to-transparent pointer-events-none z-10 animate-fade-in" />
            )}
            <div
              ref={tagContainerRef}
              onWheel={(e) => {
                const container = tagContainerRef.current;
                if (container) {
                  // Prevent vertical scroll of the page when scrolling over the horizontal tags list
                  e.preventDefault();
                  container.scrollLeft += e.deltaY;
                }
              }}
              className="flex gap-2.5 overflow-x-auto pb-2 pr-6 custom-scrollbar"
            >
              {tags.map((tag) => {
                const isSelected = selectedTags.includes(tag.name);
                const styleDetails = getTagStyleDetails(tag, isSelected);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleTag(tag.name)}
                    style={styleDetails.style}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-label-md text-xs whitespace-nowrap transition-all cursor-pointer font-semibold ${styleDetails.className}`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{tag.icon}</span>
                    {tag.name}
                  </button>
                );
              })}
              
              <button
                type="button"
                onClick={() => router.push('/tags')}
                className="flex items-center gap-1 bg-surface-container-low text-primary px-4 py-2 rounded-full font-label-md text-xs whitespace-nowrap border border-dashed border-primary hover:bg-primary-fixed transition-all cursor-pointer font-semibold"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                New Tag
              </button>
            </div>
          </div>
        </section>

        {/* Description Input */}
        <section className="flex flex-col gap-2">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold" htmlFor="event-desc">
            Note Content
          </label>
          <textarea
            className="w-full bg-surface-container-low text-on-surface font-body-md text-sm rounded-xl border-none px-4 py-3 focus:ring-2 focus:ring-primary focus:bg-surface-container-highest transition-all resize-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] outline-none"
            id="event-desc"
            placeholder="Write your note content here..."
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </section>

        {/* Notification toggle */}
        <section className="flex items-center justify-between bg-surface-container-low p-4 rounded-xl">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-on-surface-variant text-xl">notifications</span>
            <span className="font-body-md text-xs font-semibold text-on-surface">15 mins before</span>
          </div>
          <button
            onClick={() => setNotificationsEnabled(!notificationsEnabled)}
            className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${
              notificationsEnabled ? 'bg-primary' : 'bg-slate-200'
            }`}
            type="button"
          >
            <div className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${
              notificationsEnabled ? 'right-1' : 'left-1'
            }`} />
          </button>
        </section>
      </div>

      {/* Action sticky trigger */}
      <div className="absolute w-full px-6 py-4 bg-gradient-to-t from-white via-white to-transparent pt-12 pb-6 bottom-0 left-0 border-t border-slate-50">
        <button
          onClick={handleCreateEvent}
          className="w-full bg-primary text-on-primary py-3.5 rounded-full font-label-md text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(60,90,170,0.2)] hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
          type="button"
        >
          Create Note
        </button>
      </div>
    </div>
  );
}
