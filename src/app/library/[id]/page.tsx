'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { db, Note, CalendarEvent, getStorageMode, UserRoutine, SpecialFreeTime, SchedulerSettings } from '@/utils/db';
import { formatDisplayDate, formatTime12h } from '@/utils/dateTime';
import { useAppShell } from '@/components/AppShell';
import { calculateNextReview, getPreviewMilestones, getBackwardMilestones, findBestReviewDate } from '@/utils/scheduler';

export default function NoteEditorPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { showToast, tags } = useAppShell();
  
  const id = params.id as string;
  const isNew = searchParams.get('new') === 'true';

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [content, setContent] = useState('');
  const [noteTags, setNoteTags] = useState<string[]>([]);
  
  const [schedulingEnabled, setSchedulingEnabled] = useState(true);
  const [schedulingType, setSchedulingType] = useState<'one-off' | 'spaced'>('spaced');
  const [oneOffDate, setOneOffDate] = useState('');
  const [oneOffTime, setOneOffTime] = useState('10:00');
  const [isEditingOneOffDate, setIsEditingOneOffDate] = useState(false);
  const [isEditingOneOffTime, setIsEditingOneOffTime] = useState(false);
  const [planningMode, setPlanningMode] = useState<'forward' | 'backward'>('forward');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  const [loading, setLoading] = useState(true);
  const [originalNote, setOriginalNote] = useState<Note | null>(null);

  // Backward planning and calendar states
  const [deadlineDate, setDeadlineDate] = useState('');
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(new Date().getMonth());
  const [currentCalendarYear, setCurrentCalendarYear] = useState(new Date().getFullYear());
  const [tomorrowDateStr] = useState(() => new Date(Date.now() + 86400000).toLocaleDateString('en-CA'));
  const editorRef = useRef<HTMLDivElement>(null);

  // Time Manager states
  const [routines, setRoutines] = useState<UserRoutine[]>([]);
  const [specials, setSpecials] = useState<SpecialFreeTime[]>([]);
  const [bookedEvents, setBookedEvents] = useState<CalendarEvent[]>([]);
  const [schedulerSettings, setSchedulerSettings] = useState<SchedulerSettings | null>(null);

  // Load note data on mount
  useEffect(() => {
    const loadNote = async () => {
      try {
        if (isNew || id.startsWith('new-') || id === 'new') {
          // Initialize empty new note
          setTitle('');
          setSubtitle('');
          setContent('');
          setNoteTags(['Science']); // default tag
          setSchedulingEnabled(true);
          setSchedulingType('spaced');
          setOneOffDate(new Date().toLocaleDateString('en-CA'));
          setOneOffTime('10:00');
          setPlanningMode('forward');
          setDifficulty('medium');
        } else {
          const note = await db.notes.getById(id);
          if (note) {
            setOriginalNote(note);
            setTitle(note.title);
            setSubtitle(note.subtitle);
            setContent(note.content);
            setNoteTags(note.tags);
            setSchedulingEnabled(note.previousInterval !== -1); // use -1 to signify disabled scheduling
            setSchedulingType(note.scheduling_type || (note.previousInterval === 1 ? 'one-off' : 'spaced'));
            setDifficulty(note.difficulty);
            if (note.planning_mode) setPlanningMode(note.planning_mode);
            if (note.deadline_date) {
              setDeadlineDate(note.deadline_date);
              const d = new Date(note.deadline_date);
              if (!isNaN(d.getTime())) {
                setCurrentCalendarMonth(d.getMonth());
                setCurrentCalendarYear(d.getFullYear());
              }
            }

            // Fetch configuration and events
            const [allEvents, r, s, settings] = await Promise.all([
              db.events.getAll(),
              db.routines.getAll(),
              db.specialFreeTimes.getAll(),
              db.schedulerSettings.get()
            ]);
            setBookedEvents(allEvents);
            setRoutines(r);
            setSpecials(s);
            setSchedulerSettings(settings);

            const noteEvents = allEvents.filter(e => e.note_id === note.id);
            if (noteEvents.length > 0) {
              setOneOffDate(noteEvents[0].date);
              setOneOffTime(noteEvents[0].time || '10:00');
            } else {
              setOneOffDate(note.next_review_date !== 'N/A' ? note.next_review_date : new Date().toLocaleDateString('en-CA'));
              setOneOffTime('10:00');
            }
          } else {
            showToast('Note not found', 'error');
            router.push('/library');
          }
        }
      } catch (e) {
        console.error('Error loading note:', e);
      } finally {
        setLoading(false);
      }
    };
    loadNote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isNew, router]);

  // Compute preview review milestone dates based on current parameters
  const milestones = useMemo<{ date: Date; shifted: boolean; hasWarning: boolean }[]>(() => {
    if (!schedulingEnabled) return [];

    if (schedulingType === 'one-off') {
      if (oneOffDate) {
        const singleDate = new Date(oneOffDate);
        if (!isNaN(singleDate.getTime())) {
          return [{ date: singleDate, shifted: false, hasWarning: false }];
        }
      }
      return [];
    }

    let previewDates: Date[] = [];
    if (planningMode === 'backward' && deadlineDate) {
      const deadline = new Date(deadlineDate);
      if (!isNaN(deadline.getTime())) {
        previewDates = getBackwardMilestones(difficulty, deadline, new Date(), schedulerSettings?.targetRetention);
      }
    } else {
      previewDates = getPreviewMilestones(difficulty, new Date(), schedulerSettings?.targetRetention);
    }

    if (schedulerSettings && routines.length >= 0) {
      return previewDates.map(d => findBestReviewDate(
        d, routines, specials, bookedEvents,
        schedulerSettings.shiftWindowDays,
        schedulerSettings.reviewDurationMinutes
      ));
    }
    return previewDates.map(d => ({ date: d, shifted: false, hasWarning: false }));
  }, [difficulty, planningMode, deadlineDate, schedulingType, oneOffDate, schedulingEnabled, schedulerSettings, routines, specials, bookedEvents]);

  // Sync content state to editor HTML exactly once when load completes
  useEffect(() => {
    if (!loading && editorRef.current) {
      editorRef.current.innerHTML = content || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const handleDeadlineDateChange = (val: string) => {
    setDeadlineDate(val);
    if (val) {
      const date = new Date(val);
      if (!isNaN(date.getTime())) {
        setCurrentCalendarMonth(date.getMonth());
        setCurrentCalendarYear(date.getFullYear());
      }
    }
  };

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

  const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
    setContent(e.currentTarget.innerHTML);
  };

  const handleToolbarAction = (e: React.MouseEvent, command: string, value: string = '') => {
    e.preventDefault(); // Prevent editor from losing focus
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const handleAddLink = (e: React.MouseEvent) => {
    e.preventDefault();
    const url = prompt('Enter the link URL (e.g., https://example.com):');
    if (url) {
      document.execCommand('createLink', false, url);
      if (editorRef.current) {
        setContent(editorRef.current.innerHTML);
      }
    }
  };

  const handleClearFormatting = (e: React.MouseEvent) => {
    e.preventDefault();
    
    // 1. Native format removal (removes bold, italic, underline, size, etc.)
    document.execCommand('removeFormat', false);
    
    // 2. Clear color and background-color highlights (which are commonly set by copy-paste or editors)
    document.execCommand('foreColor', false, 'initial');
    document.execCommand('backColor', false, 'transparent');
    document.execCommand('hiliteColor', false, 'transparent');

    // 3. Force strip styling attributes of all elements in the selection
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const container = range.commonAncestorContainer;
      
      const elementsToClean: HTMLElement[] = [];
      if (container.nodeType === Node.ELEMENT_NODE) {
        elementsToClean.push(container as HTMLElement);
      }
      
      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_ELEMENT,
        null
      );
      
      while (walker.nextNode()) {
        const node = walker.currentNode as HTMLElement;
        if (selection.containsNode(node, true)) {
          elementsToClean.push(node);
        }
      }
      
      elementsToClean.forEach((el) => {
        if (el.style) {
          el.style.backgroundColor = '';
          el.style.color = '';
          el.style.textDecoration = '';
          el.style.fontWeight = '';
          el.style.fontStyle = '';
          
          if (!el.getAttribute('style')) {
            el.removeAttribute('style');
          }
        }
        
        // Strip out specific attributes that carry style
        el.removeAttribute('color');
        el.removeAttribute('bgcolor');
      });
    }

    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showToast('Note title is required', 'error');
      return;
    }

    // Get freshest content directly from the editor ref to prevent state lag issues
    let finalContent = content;
    if (editorRef.current) {
      finalContent = editorRef.current.innerHTML;
    }

    try {
      // Calculate scheduling details
      let nextReviewDate = '';
      let reps = 0;
      let ef = 2.5;
      let prevInt = 0;

      const hasScheduleParamsChanged = originalNote ? (
        originalNote.scheduling_type !== schedulingType ||
        originalNote.difficulty !== difficulty ||
        (originalNote.planning_mode || 'forward') !== planningMode ||
        (originalNote.deadline_date || '') !== (deadlineDate || '') ||
        (originalNote.previousInterval === -1 && schedulingEnabled) ||
        (originalNote.previousInterval !== -1 && !schedulingEnabled)
      ) : true;

      if (schedulingEnabled) {
        if (schedulingType === 'one-off') {
          nextReviewDate = oneOffDate;
          reps = 1;
          ef = 2.5;
          prevInt = 1;
        } else {
          if (originalNote && originalNote.previousInterval !== -1 && originalNote.scheduling_type === 'spaced' && !hasScheduleParamsChanged) {
            // Keep existing scheduling data if editing an existing note and schedule params didn't change
            reps = originalNote.repetitions;
            ef = originalNote.easeFactor;
            prevInt = originalNote.previousInterval;
            nextReviewDate = originalNote.next_review_date;
          } else {
            // Brand new note or schedule parameters changed
            if (planningMode === 'backward' && deadlineDate) {
              const deadline = new Date(deadlineDate);
              if (!isNaN(deadline.getTime())) {
                const backwardMilestones = getBackwardMilestones(difficulty, deadline);
                nextReviewDate = backwardMilestones[0].toLocaleDateString('en-CA');
                reps = 1;
                ef = difficulty === 'easy' ? 2.65 : difficulty === 'hard' ? 2.3 : 2.5;
                prevInt = 1;
              } else {
                showToast('Invalid deadline date, falling back to forward scheduling', 'info');
                const state = { repetitions: 0, easeFactor: 2.5, previousInterval: 0 };
                const sched = calculateNextReview(difficulty, state);
                reps = sched.repetitions;
                ef = sched.easeFactor;
                prevInt = sched.nextInterval;
                nextReviewDate = sched.nextReviewDate.toLocaleDateString('en-CA');
              }
            } else {
              // Forward SM-2
              const sched = calculateNextReview(difficulty, { repetitions: 0, easeFactor: 2.5, previousInterval: 0 }, schedulerSettings?.targetRetention);
              reps = sched.repetitions;
              ef = sched.easeFactor;
              prevInt = sched.nextInterval;
              nextReviewDate = sched.nextReviewDate.toLocaleDateString('en-CA');
            }
          }
        }
      } else {
        prevInt = -1; // signifies disabled scheduling
        nextReviewDate = 'N/A';
      }

      // Base note structure
      const noteToSave: Note = {
        id: originalNote?.id || id,
        title,
        subtitle,
        content: finalContent,
        tags: noteTags,
        difficulty,
        repetitions: reps,
        easeFactor: ef,
        previousInterval: prevInt,
        next_review_date: nextReviewDate,
        created_at: originalNote?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        is_deleted: false,
        deleted_at: null,
        scheduling_type: schedulingType
      };

      // Only store extra fields in guest mode to prevent Supabase schema issues
      const isGuestMode = getStorageMode() === 'guest';
      if (isGuestMode) {
        noteToSave.planning_mode = planningMode;
        noteToSave.deadline_date = deadlineDate;
      }

      await db.notes.save(noteToSave);
      
      // Save calendar events if scheduling is enabled
      if (schedulingEnabled && nextReviewDate !== 'N/A') {
        if (schedulingType === 'one-off') {
          // Delete old events first and recreate single one-off event
          await db.events.deleteByNoteId(noteToSave.id);
          const newEvent: CalendarEvent = {
            id: `event-note-${noteToSave.id}-0`,
            title: `${noteToSave.title} Review 1`,
            type: 'review',
            date: oneOffDate,
            time: oneOffTime,
            tags: noteTags,
            description: `Spaced repetition review 1 for: ${noteToSave.title}`,
            note_id: noteToSave.id,
            created_at: new Date().toISOString(),
            completed: false
          };
          await db.events.save(newEvent);
        } else {
          const allEvents = await db.events.getAll();
          
          // Find existing events: match by note_id, event ID pattern, or description matching original note title
          const existingEvents = allEvents.filter(e => {
            if (e.note_id === noteToSave.id) return true;
            if (e.type === 'review' && e.id.startsWith(`event-note-${noteToSave.id}-`)) return true;
            
            if (e.type === 'review' && !e.note_id && originalNote) {
              const origTitle = originalNote.title.toLowerCase();
              const descLower = e.description.toLowerCase();
              const titleLower = e.title.toLowerCase();
              
              if (descLower.includes(`for: ${origTitle}`) || 
                  titleLower.startsWith(`${origTitle} review`)) {
                return true;
              }
            }
            return false;
          });

          // Set note_id for any matching events that didn't have it set yet
          for (const event of existingEvents) {
            if (event.note_id !== noteToSave.id) {
              event.note_id = noteToSave.id;
              await db.events.save(event);
            }
          }

          if (!hasScheduleParamsChanged && existingEvents.length > 0 && existingEvents.length > 1) {
            // Just update title, tags, and description for existing events
            for (let i = 0; i < existingEvents.length; i++) {
              const event = existingEvents[i];
              event.title = `${noteToSave.title} Review ${i + 1}`;
              event.tags = noteTags;
              event.description = `Spaced repetition review ${i + 1} for: ${noteToSave.title}`;
              await db.events.save(event);
            }
          } else {
            // Params changed or no existing events: delete and regenerate
            await db.events.deleteByNoteId(noteToSave.id);

            const milestoneDates = planningMode === 'backward' && deadlineDate
              ? getBackwardMilestones(difficulty, new Date(deadlineDate), new Date(), schedulerSettings?.targetRetention)
              : getPreviewMilestones(difficulty, new Date(), schedulerSettings?.targetRetention);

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
                  noteToSave.id
                );
                mDate = best.date;
                timeWarning = best.hasWarning;
                timeShifted = best.shifted;
                eventTime = best.time;
              }

              const mDateStr = mDate.toLocaleDateString('en-CA');
              const newEvent: CalendarEvent = {
                id: `event-note-${noteToSave.id}-${i}`,
                title: `${noteToSave.title} Review ${i + 1}`,
                type: 'review',
                date: mDateStr,
                time: eventTime,
                tags: noteTags,
                description: `Spaced repetition review ${i + 1} for: ${noteToSave.title}`,
                note_id: noteToSave.id,
                created_at: new Date().toISOString(),
                completed: false,
                time_warning: timeWarning,
                time_shifted: timeShifted
              };
              await db.events.save(newEvent);
              bookedEvents.push(newEvent);
            }
          }
        }
      } else {
        // Remove associated events if disabled
        await db.events.deleteByNoteId(noteToSave.id);
      }

      showToast('Note saved successfully!', 'success');
      router.push('/library');
    } catch (e) {
      console.error('Error saving note:', e);
      showToast('Failed to save note', 'error');
    }
  };

  const handleDelete = async () => {
    if (isNew) {
      router.push('/library');
      return;
    }

    try {
      await db.notes.softDelete(id);
      await db.events.deleteByNoteId(id); // delete matching reviews
      showToast('Note moved to Trash', 'info');
      router.push('/library');
    } catch (e) {
      console.error('Error deleting note:', e);
      showToast('Failed to delete note', 'error');
    }
  };

  const handleToggleTag = (tagName: string) => {
    if (noteTags.includes(tagName)) {
      setNoteTags(noteTags.filter((t) => t !== tagName));
    } else {
      setNoteTags([...noteTags, tagName]);
    }
  };

  // Generate calendar grid dates for selected month/year
  const renderCalendarDays = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // First day of selected month
    const firstDay = new Date(currentCalendarYear, currentCalendarMonth, 1);
    const startingDay = firstDay.getDay(); // 0 is Sunday, etc.
    
    // Total days in selected month
    const totalDays = new Date(currentCalendarYear, currentCalendarMonth + 1, 0).getDate();
    
    const cells = [];
    
    // Pad previous month days
    for (let i = 0; i < startingDay; i++) {
      cells.push(<div key={`pad-${i}`} className="aspect-square flex items-center justify-center text-xs text-outline/25"></div>);
    }
    
    // Fill selected month days
    for (let day = 1; day <= totalDays; day++) {
      const cellDate = new Date(currentCalendarYear, currentCalendarMonth, day);
      cellDate.setHours(0, 0, 0, 0);
      
      const isToday = cellDate.getTime() === today.getTime();
      
      // Check if this date matches any review milestones
      const matchedMilestone = milestones.find((m) => {
        return m.date.getDate() === cellDate.getDate() && 
               m.date.getMonth() === cellDate.getMonth() &&
               m.date.getFullYear() === cellDate.getFullYear();
      });
      
      const isDeadline = deadlineDate && 
        cellDate.getDate() === new Date(deadlineDate).getDate() && 
        cellDate.getMonth() === new Date(deadlineDate).getMonth() &&
        cellDate.getFullYear() === new Date(deadlineDate).getFullYear();
      
      let dayClass = "text-on-surface-variant hover:bg-slate-100 rounded-full transition-colors";
      if (isToday) {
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
      
      const isSelectable = planningMode === 'backward' && cellDate > today;
      const cursorClass = isSelectable ? "cursor-pointer" : "";
      
      const handleDayClick = () => {
        if (isSelectable) {
          const yearStr = cellDate.getFullYear();
          const monthStr = String(cellDate.getMonth() + 1).padStart(2, '0');
          const dayStr = String(cellDate.getDate()).padStart(2, '0');
          const dateStr = `${yearStr}-${monthStr}-${dayStr}`;
          handleDeadlineDateChange(dateStr);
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

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[500px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="pt-8 px-gutter md:px-section-margin max-w-[1140px] mx-auto flex flex-col gap-8 pb-32 animate-fade-in">
      {/* Editor Custom Toolbar actions */}
      <section className="flex justify-between items-center bg-white rounded-2xl px-6 py-3 border border-slate-100 shadow-sm">
        <button
          onClick={() => router.push('/library')}
          className="flex items-center gap-1 text-slate-500 hover:text-primary transition-colors text-sm font-semibold"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span> Back
        </button>

        <div className="flex items-center gap-4">
          <button
            onClick={handleSave}
            className="text-primary hover:opacity-80 active:scale-95 duration-200"
            title="Save Note"
          >
            <span className="material-symbols-outlined text-2xl">save</span>
          </button>
          {!isNew && (
            <button
              onClick={handleDelete}
              className="text-error/80 hover:text-error active:scale-95 duration-200"
              title="Delete Note"
            >
              <span className="material-symbols-outlined text-2xl">delete</span>
            </button>
          )}
        </div>
      </section>

      {/* Metadata Header Inputs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <input
            className="bg-transparent border-none outline-none font-headline-xl text-3xl font-bold text-on-background placeholder:text-outline w-full focus:ring-0 px-0 font-epilogue"
            placeholder="Note Title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className="bg-transparent border-none outline-none font-body-lg text-lg text-on-surface-variant placeholder:text-outline-variant w-full focus:ring-0 px-0"
            placeholder="Sub-title or brief description..."
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>

        {/* Tags Selection Badges */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {tags.map((tag) => {
            const isSelected = noteTags.includes(tag.name);
            return (
              <button
                key={tag.id}
                onClick={() => handleToggleTag(tag.name)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label-sm text-xs font-semibold border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-low text-on-surface-variant border-transparent'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{tag.icon}</span>
                {tag.name}
              </button>
            );
          })}
          
          <button
            onClick={() => router.push('/tags')}
            className="flex items-center gap-1 text-on-surface-variant hover:text-primary transition-colors px-3 py-1.5 rounded-full border border-dashed border-outline-variant font-label-sm text-xs"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            Add Tag
          </button>
        </div>
      </section>

      {/* Insert File Box */}
      <div 
        onClick={() => showToast('Image uploading simulated! File placeholder added.', 'info')}
        className="p-6 border-2 border-dashed border-primary-container/30 bg-surface-container-low/50 rounded-xl flex flex-col items-center justify-center gap-2 group hover:border-primary/50 transition-all cursor-pointer"
      >
        <div className="w-12 h-12 rounded-full bg-primary-container/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
          <span className="material-symbols-outlined text-2xl">upload_file</span>
        </div>
        <div className="text-center">
          <p className="font-label-md text-sm font-semibold text-on-surface">Insert File or Picture</p>
          <p className="font-label-sm text-xs text-outline-variant">Drag and drop or click to browse</p>
        </div>
      </div>

      {/* Text Editor Workspace */}
      <section className="relative">
        <div className="bg-white rounded-2xl shadow-soft border border-slate-100 min-h-[400px] flex flex-col relative overflow-hidden">
          {/* Rich Text Editor Toolbar */}
          <div className="bg-slate-50/80 backdrop-blur-sm border-b border-slate-100 px-4 py-2 flex flex-wrap items-center gap-1.5 z-10 select-none">
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'formatBlock', '<h2>')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface-variant font-bold text-xs"
              title="Heading (H2)"
            >
              H2
            </button>
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'formatBlock', '<p>')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface-variant"
              title="Paragraph text"
            >
              <span className="material-symbols-outlined text-lg">notes</span>
            </button>
            <div className="w-px h-6 bg-slate-200 mx-1"></div>
            
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'bold')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface font-bold text-base"
              title="Bold"
            >
              B
            </button>
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'italic')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface italic font-serif text-base"
              title="Italic"
            >
              I
            </button>
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'underline')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface underline text-base"
              title="Underline"
            >
              U
            </button>
            <div className="w-px h-6 bg-slate-200 mx-1"></div>

            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'insertUnorderedList')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface-variant"
              title="Bullet List"
            >
              <span className="material-symbols-outlined text-lg">format_list_bulleted</span>
            </button>
            <button 
              onMouseDown={(e) => handleToolbarAction(e, 'insertOrderedList')}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface-variant"
              title="Numbered List"
            >
              <span className="material-symbols-outlined text-lg">format_list_numbered</span>
            </button>
            <button 
              onMouseDown={handleAddLink}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-primary/10 transition-colors text-on-surface-variant"
              title="Insert Link"
            >
              <span className="material-symbols-outlined text-lg">add_link</span>
            </button>
            <div className="w-px h-6 bg-slate-200 mx-1"></div>

            <button 
              onMouseDown={handleClearFormatting}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-error/10 hover:text-error transition-colors text-slate-400"
              title="Clear Formatting"
            >
              <span className="material-symbols-outlined text-lg">format_clear</span>
            </button>
          </div>

          {/* Text Editor Workspace */}
          <div className="p-6 md:p-8 flex-grow">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Start typing your notes here..."
              onInput={handleEditorInput}
              className="w-full min-h-[350px] bg-transparent border-none outline-none text-on-background leading-relaxed placeholder:text-outline font-body-md text-base resize-none rich-editor"
            />
          </div>
        </div>
      </section>

      {/* Smart Scheduling Section */}
      <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-headline-md text-base font-bold text-on-background flex items-center gap-2 font-epilogue">
              <span className="material-symbols-outlined text-primary text-xl">calendar_month</span>
              Study Scheduling
            </h3>
            <p className="text-xs text-on-surface-variant mt-1">Configure spaced repetition for this note.</p>
          </div>
          
          <button
            onClick={() => setSchedulingEnabled(!schedulingEnabled)}
            className={`w-12 h-6 rounded-full relative transition-colors duration-200 flex items-center px-1 cursor-pointer ${
              schedulingEnabled ? 'bg-primary' : 'bg-slate-200'
            }`}
          >
            <div className={`w-4 h-4 bg-white rounded-full absolute transition-all duration-200 ${
              schedulingEnabled ? 'right-1' : 'left-1'
            }`} />
          </button>
        </div>

        {schedulingEnabled && (
          <div className="flex flex-col gap-6 pt-4 border-t border-slate-100">
            {/* Scheduling Type Switcher */}
            <div className="flex bg-slate-50 p-1 rounded-xl max-w-md">
              <button
                type="button"
                onClick={() => setSchedulingType('one-off')}
                className={`flex-grow py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer text-center ${
                  schedulingType === 'one-off'
                    ? 'bg-white shadow-sm text-primary font-bold'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                One-off Review
              </button>
              <button
                type="button"
                onClick={() => setSchedulingType('spaced')}
                className={`flex-grow py-2 rounded-lg font-semibold text-xs transition-all cursor-pointer text-center ${
                  schedulingType === 'spaced'
                    ? 'bg-white shadow-sm text-primary font-bold'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                Spaced Repetition
              </button>
            </div>

            {schedulingType === 'one-off' ? (
              /* Date & Time Settings for One-off Review */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
                {/* Date Picker */}
                <div className="flex items-center justify-between bg-white rounded-xl p-3 shadow-sm border border-slate-100/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed">
                      <span className="material-symbols-outlined icon-fill text-xl">calendar_today</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Suggested Date</span>
                      {isEditingOneOffDate ? (
                        <input
                          type="date"
                          value={oneOffDate}
                          onChange={(e) => {
                            setOneOffDate(e.target.value);
                            setIsEditingOneOffDate(false);
                          }}
                          onBlur={() => setIsEditingOneOffDate(false)}
                          className="text-xs border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                          autoFocus
                        />
                      ) : (
                        <span className="text-sm font-semibold text-slate-700">
                          {oneOffDate ? formatDisplayDate(oneOffDate) : 'Select Date'}
                        </span>
                      )}
                    </div>
                  </div>
                  {!isEditingOneOffDate && (
                    <button
                      type="button"
                      onClick={() => setIsEditingOneOffDate(true)}
                      className="text-primary text-xs font-semibold hover:opacity-80"
                    >
                      Edit
                    </button>
                  )}
                </div>

                {/* Time Picker */}
                <div className="flex items-center justify-between bg-white rounded-xl p-3 shadow-sm border border-slate-100/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed">
                      <span className="material-symbols-outlined icon-fill text-xl">schedule</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Time</span>
                      {isEditingOneOffTime ? (
                        <input
                          type="time"
                          value={oneOffTime}
                          onChange={(e) => {
                            setOneOffTime(e.target.value);
                            setIsEditingOneOffTime(false);
                          }}
                          onBlur={() => setIsEditingOneOffTime(false)}
                          className="text-xs border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                          autoFocus
                        />
                      ) : (
                        <span className="text-sm font-semibold text-slate-700">
                          {formatTime12h(oneOffTime)}
                        </span>
                      )}
                    </div>
                  </div>
                  {!isEditingOneOffTime && (
                    <button
                      type="button"
                      onClick={() => setIsEditingOneOffTime(true)}
                      className="text-primary text-xs font-semibold hover:opacity-80"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Spaced Repetition Settings */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Planning Mode segment */}
                <div className="flex flex-col gap-3">
                  <span className="font-label-md text-xs text-on-surface-variant font-semibold">Planning Direction</span>
                  <div className="flex bg-surface-container-low rounded-lg p-1">
                    <button
                      type="button"
                      onClick={() => setPlanningMode('forward')}
                      className={`flex-1 py-1.5 rounded-md text-xs font-semibold text-center transition-all cursor-pointer ${
                        planningMode === 'forward'
                          ? 'bg-white text-on-surface shadow-sm'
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
                      className={`flex-1 py-1.5 rounded-md text-xs font-semibold text-center transition-all cursor-pointer ${
                        planningMode === 'backward'
                          ? 'bg-white text-on-surface shadow-sm'
                          : 'text-on-surface-variant hover:bg-surface-variant/30'
                      }`}
                    >
                      Backward
                    </button>
                  </div>

                  {/* Deadline Date Picker (Visible when backward planning is enabled) */}
                  {planningMode === 'backward' && (
                    <div className="flex flex-col gap-1.5 mt-2 animate-fade-in">
                      <label className="text-xs text-on-surface-variant font-bold flex items-center gap-1">
                        <span className="material-symbols-outlined text-xs text-error">flag</span>
                        Final Deadline Date
                      </label>
                      <input
                        type="date"
                        min={tomorrowDateStr} // deadline must be at least tomorrow
                        value={deadlineDate}
                        onChange={(e) => handleDeadlineDateChange(e.target.value)}
                        className="w-full px-3 py-2 bg-surface-container-low text-on-surface text-xs rounded-lg border border-slate-200 outline-none focus:border-primary cursor-pointer font-semibold"
                      />
                    </div>
                  )}

                  <p className="text-[10px] text-outline text-center mt-1">
                    {planningMode === 'forward' 
                      ? 'Reviews will be scheduled from today onwards.' 
                      : 'Reviews will be backtracked from the selected deadline.'}
                  </p>
                </div>

                {/* Difficulty Level chips */}
                <div className="flex flex-col gap-3">
                  <span className="font-label-md text-xs text-on-surface-variant font-semibold">Initial Difficulty</span>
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
              </div>
            )}

            {/* Calendar Preview Grid */}
            <div className="col-span-full mt-2 p-4 bg-primary-container/10 rounded-xl border border-primary-container/20">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-label-md text-xs font-bold text-on-primary-container flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">calendar_today</span>
                  Preview Calendar
                </h4>
                {schedulingType === 'spaced' && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    {difficulty === 'easy' ? 'Low Intensity' : difficulty === 'hard' ? 'High Intensity' : 'Medium Intensity'}
                  </span>
                )}
              </div>
              <div className="bg-white/60 rounded-lg p-3">
                {/* Calendar Navigation Header */}
                <div className="flex items-center justify-between mb-3 px-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="p-1 rounded-full hover:bg-slate-200 text-slate-600 transition-colors flex items-center justify-center cursor-pointer font-bold"
                  >
                    <span className="material-symbols-outlined text-base">chevron_left</span>
                  </button>
                  <span className="text-xs font-bold text-on-surface font-epilogue">
                    {new Date(currentCalendarYear, currentCalendarMonth).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="p-1 rounded-full hover:bg-slate-200 text-slate-600 transition-colors flex items-center justify-center cursor-pointer font-bold"
                  >
                    <span className="material-symbols-outlined text-base">chevron_right</span>
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center mb-2 font-semibold">
                  <span className="text-[10px] text-outline uppercase">S</span>
                  <span className="text-[10px] text-outline uppercase">M</span>
                  <span className="text-[10px] text-outline uppercase">T</span>
                  <span className="text-[10px] text-outline uppercase">W</span>
                  <span className="text-[10px] text-outline uppercase">T</span>
                  <span className="text-[10px] text-outline uppercase">F</span>
                  <span className="text-[10px] text-outline uppercase">S</span>
                </div>
                
                <div className="grid grid-cols-7 gap-1">
                  {renderCalendarDays()}
                </div>
              </div>
              <p className="mt-3 text-[10px] text-center text-on-primary-container/60 font-semibold italic">
                {schedulingType === 'one-off' 
                  ? 'Highlighted circle indicates your scheduled one-off review.'
                  : 'Highlighted circles indicate your scheduled review milestones.'}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
