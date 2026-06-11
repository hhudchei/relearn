'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, CalendarEvent, Note } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function SchedulePage() {
  const router = useRouter();
  const { showToast, tags } = useAppShell();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('month');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch all calendar events and notes on mount
  useEffect(() => {
    const loadEventsAndNotes = async () => {
      try {
        const allNotes = await db.notes.getAll();
        setNotes(allNotes);
        const allEvents = await db.events.getAll();
        setEvents(allEvents);
        // Run sync and repair proactively
        await syncAndRepairEvents(allEvents);
      } catch (e) {
        console.error('Error fetching calendar events:', e);
      } finally {
        setLoading(false);
      }
    };
    loadEventsAndNotes();
  }, []);

  const formatDateLocal = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const getEventDetails = (event: CalendarEvent) => {
    // 1. Resolve primary tag color if event has tags
    let hexColor = '';
    let hasTagColor = false;
    
    if (event.tags && event.tags.length > 0) {
      const primaryTagName = event.tags[0];
      const matchedTag = tags.find(t => t.name.toLowerCase() === primaryTagName.toLowerCase());
      if (matchedTag) {
        const colorVal = matchedTag.color;
        if (colorVal.startsWith('#')) {
          hexColor = colorVal;
        } else {
          const presets: Record<string, string> = {
            primary: '#3c5aaa',
            secondary: '#49654d',
            tertiary: '#715c00',
            outline: '#747682',
            error: '#ba1a1a'
          };
          hexColor = presets[colorVal] || '#747682';
        }
        hasTagColor = true;
      }
    }
    
    // 2. Fall back to event-type colors if no tag color is found
    if (!hasTagColor) {
      if (event.type === 'manual' || !event.note_id) {
        hexColor = '#747682'; // Slate grey for manual
      } else {
        const linkedNote = notes.find(n => n.id === event.note_id);
        const isSpaced = linkedNote ? (linkedNote.scheduling_type === 'spaced') : true;
        hexColor = isSpaced ? '#3c5aaa' : '#715c00'; // Primary periwinkle vs Tertiary amber
      }
    }
    
    // 3. Determine icon and name based on type
    let icon = 'calendar_month';
    let typeName = 'Manual Event';
    
    if (event.type === 'review' && event.note_id) {
      const linkedNote = notes.find(n => n.id === event.note_id);
      const isSpaced = linkedNote ? (linkedNote.scheduling_type === 'spaced') : true;
      icon = isSpaced ? 'sync' : 'sticky_note_2';
      typeName = isSpaced ? 'Spaced Repetition' : 'One-off Review';
    }

    return {
      icon,
      typeName,
      hexColor
    };
  };

  const getTagStyleDetails = (tagName: string) => {
    const matchedTag = tags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
    if (matchedTag) {
      const colorVal = matchedTag.color;
      const icon = matchedTag.icon || 'sell';
      
      if (colorVal.startsWith('#')) {
        return {
          style: {
            backgroundColor: `${colorVal}26`, // 15% opacity
            color: colorVal,
            borderColor: `${colorVal}40`
          },
          className: 'border',
          icon
        };
      }
      
      let colorClass = 'bg-slate-100 text-slate-600 border-slate-200';
      if (colorVal === 'primary') colorClass = 'bg-[#3c5aaa]/20 text-[#3c5aaa] border-[#3c5aaa]/10';
      else if (colorVal === 'secondary') colorClass = 'bg-[#49654d]/20 text-[#49654d] border-[#49654d]/10';
      else if (colorVal === 'tertiary') colorClass = 'bg-[#715c00]/20 text-[#715c00] border-[#715c00]/10';
      else if (colorVal === 'outline') colorClass = 'bg-[#747682]/20 text-[#747682] border-[#747682]/10';
      else if (colorVal === 'error') colorClass = 'bg-[#ba1a1a]/20 text-[#ba1a1a] border-[#ba1a1a]/10';
      
      return {
        className: `border ${colorClass}`,
        icon
      };
    }
    
    return {
      className: 'bg-slate-100 text-slate-600 border-slate-200 border',
      icon: 'sell'
    };
  };

  const handleToggleComplete = async (event: CalendarEvent) => {
    try {
      const updatedCompleted = !event.completed;
      
      // Update the event in database
      const updatedEvent = { ...event, completed: updatedCompleted };
      await db.events.save(updatedEvent);
      
      // Update local events state
      setEvents(prev => prev.map(e => e.id === event.id ? updatedEvent : e));
      
      // If linked to a note, recalculate next_review_date
      if (event.note_id && event.type === 'review') {
        const allEvents = await db.events.getAll();
        const noteEvents = allEvents.filter(e => e.note_id === event.note_id && e.type === 'review');
        
        // Find the earliest uncompleted event
        const uncompletedNoteEvents = noteEvents
          .filter(e => e.id === event.id ? !updatedCompleted : !e.completed)
          .sort((a, b) => a.date.localeCompare(b.date));
          
        const nextReviewDate = uncompletedNoteEvents.length > 0 ? uncompletedNoteEvents[0].date : 'N/A';
        
        const note = await db.notes.getById(event.note_id);
        if (note) {
          note.next_review_date = nextReviewDate;
          await db.notes.save(note);
          
          // Update local notes state
          setNotes(prev => prev.map(n => n.id === note.id ? { ...n, next_review_date: nextReviewDate } : n));
        }
      }
      
      showToast(updatedCompleted ? 'Review marked as done!' : 'Review marked as incomplete', 'success');
    } catch (e) {
      console.error('Error toggling event completion:', e);
      showToast('Failed to update event status', 'error');
    }
  };

  // Synchronize calendar events with notes: update titles/tags and repair missing note_ids
  const syncAndRepairEvents = async (allEvents: CalendarEvent[]) => {
    try {
      const activeNotes = await db.notes.getAll();
      const deletedNotes = await db.notes.getDeleted();
      const allNotes = [...activeNotes, ...deletedNotes];
      let hasChanged = false;
      const updatedEvents = [...allEvents];

      for (let i = 0; i < updatedEvents.length; i++) {
        const event = updatedEvents[i];
        
        // Case 1: Event already has note_id, check if it needs sync
        if (event.type === 'review' && event.note_id) {
          const matchingNote = allNotes.find(n => n.id === event.note_id);
          if (matchingNote) {
            // If the note is soft-deleted, remove its review event from the calendar
            if (matchingNote.is_deleted) {
              await db.events.delete(event.id);
              hasChanged = true;
              continue;
            }

            let suffix = '';
            const reviewIndex = event.title.toLowerCase().lastIndexOf('review');
            if (reviewIndex !== -1) {
              suffix = event.title.substring(reviewIndex + 6).trim();
            }
            const expectedTitle = suffix 
              ? `${matchingNote.title} Review ${suffix}`
              : `${matchingNote.title} Review`;
            const expectedDesc = `Spaced repetition review ${suffix || 1} for: ${matchingNote.title}`;
            
            const tagsMatch = JSON.stringify(event.tags) === JSON.stringify(matchingNote.tags);
            if (event.title !== expectedTitle || event.description !== expectedDesc || !tagsMatch) {
              event.title = expectedTitle;
              event.description = expectedDesc;
              event.tags = matchingNote.tags;
              await db.events.save(event);
              hasChanged = true;
            }
          } else {
            // Note was hard-deleted or doesn't exist: clean up the review event
            await db.events.delete(event.id);
            hasChanged = true;
            continue;
          }
        }
        
        // Case 2: Event is a review but has no note_id, try to repair using ID or title/description matching
        else if (event.type === 'review' && !event.note_id) {
          let foundNoteId = '';
          
          // 1. Try to extract from ID: map default event-1 to note-1, otherwise check event-note-{noteId}-{index} format
          if (event.id === 'event-1') {
            foundNoteId = 'note-1';
          } else if (event.id.startsWith('event-note-')) {
            const parts = event.id.split('-');
            if (parts.length >= 4) {
              foundNoteId = parts.slice(2, -1).join('-');
            }
          }
          
          let matchingNote = null;
          if (foundNoteId) {
            matchingNote = allNotes.find(n => n.id === foundNoteId);
            if (!matchingNote) {
              // Note was hard-deleted or doesn't exist anymore: delete the review event
              await db.events.delete(event.id);
              hasChanged = true;
              continue;
            }
          }
          
          // 2. Fall back to title/description matching if ID extraction didn't work or note wasn't found
          if (!matchingNote) {
            let noteTitleQuery = '';
            if (event.description.includes('for: ')) {
              noteTitleQuery = event.description.split('for: ')[1]?.trim();
            } else {
              const reviewIndex = event.title.toLowerCase().lastIndexOf('review');
              if (reviewIndex !== -1) {
                noteTitleQuery = event.title.substring(0, reviewIndex).trim();
              }
            }

            if (noteTitleQuery) {
              // Exact match
              matchingNote = allNotes.find(n => n.title.toLowerCase() === noteTitleQuery.toLowerCase());
              
              // Substring match
              if (!matchingNote) {
                matchingNote = allNotes.find(n => 
                  n.title.toLowerCase().includes(noteTitleQuery.toLowerCase()) || 
                  noteTitleQuery.toLowerCase().includes(n.title.toLowerCase())
                );
              }
            }
          }

          if (matchingNote) {
            // If the note is soft-deleted, remove its review event from the calendar
            if (matchingNote.is_deleted) {
              await db.events.delete(event.id);
              hasChanged = true;
              continue;
            }

            event.note_id = matchingNote.id;
            let suffix = '';
            const reviewIndex = event.title.toLowerCase().lastIndexOf('review');
            if (reviewIndex !== -1) {
              suffix = event.title.substring(reviewIndex + 6).trim();
            }
            event.title = suffix 
              ? `${matchingNote.title} Review ${suffix}`
              : `${matchingNote.title} Review`;
            event.tags = matchingNote.tags;
            event.description = `Spaced repetition review ${suffix || 1} for: ${matchingNote.title}`;
            await db.events.save(event);
            hasChanged = true;
          }
        }
      }

      if (hasChanged) {
        const freshEvents = await db.events.getAll();
        setEvents(freshEvents);
      }
    } catch (e) {
      console.error('Error in syncAndRepairEvents:', e);
    }
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handlePrevDay = () => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 1);
    setSelectedDate(prev);
    setCurrentDate(prev);
  };

  const handleNextDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
    setCurrentDate(next);
  };

  // Filter events for the selected day
  const getSelectedDayEvents = () => {
    const dateStr = formatDateLocal(selectedDate);
    return events.filter((e) => e.date === dateStr);
  };

  const getEventsForDate = (date: Date) => {
    const dateStr = formatDateLocal(date);
    return events.filter((e) => e.date === dateStr);
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const getEventTagColorClass = (tagName: string) => {
    const normalized = tagName.toLowerCase();
    if (normalized === 'science' || normalized === 'biology') return 'bg-primary-container/30 text-primary';
    if (normalized === 'literature') return 'bg-tertiary-container/30 text-tertiary';
    if (normalized === 'math' || normalized === 'physics') return 'bg-secondary-container/30 text-secondary';
    return 'bg-slate-100 text-slate-600';
  };

  const renderMonthGrid = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const startingDay = firstDay.getDay(); // 0 is Sunday, etc.
    const totalDays = new Date(year, month + 1, 0).getDate();

    const cells = [];

    // Pad previous month days
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = startingDay - 1; i >= 0; i--) {
      cells.push(
        <div key={`pad-${i}`} className="aspect-square p-2 rounded-lg bg-transparent flex flex-col items-center">
          <span className="font-label-md text-sm text-outline-variant/60">{prevMonthDays - i}</span>
        </div>
      );
    }

    // Fill current month days
    for (let day = 1; day <= totalDays; day++) {
      const cellDate = new Date(year, month, day);
      cellDate.setHours(0, 0, 0, 0);

      const cellDateStr = formatDateLocal(cellDate);
      const isSelected = formatDateLocal(selectedDate) === cellDateStr;
      const dateEvents = getEventsForDate(cellDate);
      const isCompletedStudyDay = dateEvents.length > 0 && dateEvents.every(e => e.completed);

      let cellClass = 'bg-surface-container hover:bg-surface-variant text-on-surface';
      let textClass = 'text-on-surface';

      if (isSelected) {
        cellClass = 'bg-tertiary-fixed shadow-inner ring-2 ring-tertiary ring-offset-2 ring-offset-surface-container-lowest';
        textClass = 'text-on-tertiary-fixed font-bold';
      } else if (isCompletedStudyDay) {
        cellClass = 'bg-secondary-fixed hover:bg-secondary-fixed-dim';
        textClass = 'text-on-secondary-fixed';
      }

      cells.push(
        <div
          key={`day-${day}`}
          onClick={() => setSelectedDate(cellDate)}
          className={`aspect-square p-1 md:p-2 rounded-lg ${cellClass} transition-colors flex flex-col items-center justify-start cursor-pointer relative group`}
        >
          <span className={`font-label-md text-sm ${textClass}`}>{day}</span>

          {/* Event Indicators for mobile (dots) */}
          {dateEvents.length > 0 && (
            <div className="flex gap-[2px] mt-1 md:hidden">
              {dateEvents.slice(0, 3).map((e) => {
                const details = getEventDetails(e);
                return (
                  <div
                    key={e.id}
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: e.completed ? '#49654d' : details.hexColor }}
                  />
                );
              })}
            </div>
          )}

          {/* Event Pills for Desktop */}
          {dateEvents.length > 0 && (
            <div className="hidden md:flex flex-col w-full gap-0.5 mt-1">
              {dateEvents.slice(0, 2).map((e) => {
                const details = getEventDetails(e);
                
                if (e.completed) {
                  return (
                    <div
                      key={e.id}
                      className="text-[9px] px-1 rounded truncate leading-tight font-semibold border bg-secondary-container text-on-secondary-container opacity-60 line-through"
                    >
                      {e.title}
                    </div>
                  );
                }
                
                return (
                  <div
                    key={e.id}
                    className="text-[9px] px-1 rounded truncate leading-tight font-semibold border"
                    style={{
                      backgroundColor: `${details.hexColor}26`,
                      color: details.hexColor,
                      borderColor: `${details.hexColor}40`
                    }}
                  >
                    {e.title}
                  </div>
                );
              })}
              {dateEvents.length > 2 && (
                <div className="text-[8px] text-center text-outline leading-tight font-bold">
                  +{dateEvents.length - 2} more
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    // Pad next month days to complete grid row
    const totalGridCells = cells.length;
    const remainingCells = 42 - totalGridCells; // Standard 6-week grid
    for (let day = 1; day <= remainingCells; day++) {
      cells.push(
        <div key={`next-pad-${day}`} className="aspect-square p-2 rounded-lg bg-transparent flex flex-col items-center">
          <span className="font-label-md text-sm text-outline-variant/60">{day}</span>
        </div>
      );
    }

    return cells;
  };

  const renderAgendaList = () => {
    const dayEvents = getSelectedDayEvents();
    if (dayEvents.length === 0) {
      return (
        <div className="rounded-xl border-2 border-dashed border-outline-variant p-6 flex flex-col items-center justify-center text-center mt-4 bg-white/40">
          <span className="material-symbols-outlined text-outline text-3xl mb-2">event_available</span>
          <p className="font-body-md text-sm text-outline font-semibold">
            Evening looks clear.<br />Great time to relax or add a light review session.
          </p>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 mt-4">
        {dayEvents.map((event) => {
          const details = getEventDetails(event);
          return (
            <div
              key={event.id}
              onClick={() => event.note_id && router.push(`/library/${event.note_id}`)}
              className={`glass-panel rounded-xl p-4 flex gap-4 items-start border relative overflow-hidden shadow-soft transition-all hover:-translate-y-0.5 ${
                event.note_id ? 'cursor-pointer hover:border-slate-300' : ''
              } ${event.completed ? 'opacity-65' : ''}`}
              style={{ borderColor: `${details.hexColor}33` }}
            >
              <div 
                className="absolute left-0 top-0 bottom-0 w-1.5 rounded-l-xl" 
                style={{ backgroundColor: details.hexColor }}
              />
              <div className="flex flex-col items-center justify-center min-w-[50px] font-semibold text-xs text-on-surface">
                <span>{event.time}</span>
                <span className="text-[10px] text-outline uppercase">
                  {parseInt(event.time.split(':')[0]) >= 12 ? 'PM' : 'AM'}
                </span>
              </div>
              <div className="flex-1">
                <h4 className={`font-body-md text-sm font-bold text-on-surface leading-tight flex items-center gap-1.5 ${
                  event.completed ? 'line-through text-outline' : ''
                }`}>
                  {event.type === 'review' && (
                    <span 
                      className="material-symbols-outlined text-xs font-bold" 
                      style={{ color: details.hexColor }}
                      title={details.typeName}
                    >
                      {details.icon}
                    </span>
                  )}
                  {event.title}
                </h4>
                <p className="font-body-md text-xs text-outline mt-1 font-medium">
                  {event.description}
                </p>
                {event.tags.length > 0 && (
                  <div className="flex gap-1.5 mt-2.5 flex-wrap">
                    {event.tags.map((t, i) => {
                      const styleDetails = getTagStyleDetails(t);
                      return (
                        <div 
                          key={i} 
                          style={styleDetails.style}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${styleDetails.className}`}
                        >
                          <span className="material-symbols-outlined text-[10px] font-semibold">{styleDetails.icon}</span>
                          {t}
                        </div>
                      );
                    })}
                  </div>
                )}
                {event.time_warning && !event.completed && (
                  <div className="flex items-center gap-1.5 mt-2.5 p-2 bg-error/10 border border-error/20 rounded-lg text-error font-semibold text-[10px]">
                    <span className="material-symbols-outlined text-[14px]">warning</span>
                    Insufficient free time. Consider shifting to another day.
                  </div>
                )}
                {event.time_shifted && !event.time_warning && !event.completed && (
                  <div className="flex items-center gap-1.5 mt-2.5 p-2 bg-[#715c00]/10 border border-[#715c00]/20 rounded-lg text-[#715c00] font-semibold text-[10px]">
                    <span className="material-symbols-outlined text-[14px]">info</span>
                    Date automatically shifted to find free time.
                  </div>
                )}
              </div>
              
              {/* Mark as Done Checkbox */}
              <div className="flex items-center justify-center self-center pl-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleComplete(event);
                  }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all cursor-pointer ${
                    event.completed
                      ? 'bg-secondary border-secondary text-white shadow-sm'
                      : 'border-slate-200 hover:border-secondary hover:text-secondary text-transparent'
                  }`}
                  title={event.completed ? 'Mark as incomplete' : 'Mark as completed'}
                >
                  <span className="material-symbols-outlined text-base font-bold">check</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderWeekView = () => {
    // Renders the 7 days of the current week surrounding selectedDate
    const today = new Date(selectedDate);
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay()); // Start on Sunday

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const dayDate = new Date(startOfWeek);
      dayDate.setDate(startOfWeek.getDate() + i);
      dayDate.setHours(0, 0, 0, 0);
      
      const isSelected = formatDateLocal(selectedDate) === formatDateLocal(dayDate);
      const dayEvents = getEventsForDate(dayDate);
      
      weekDays.push(
        <div
          key={i}
          onClick={() => setSelectedDate(dayDate)}
          className={`flex-1 py-3 px-2 rounded-xl flex flex-col items-center gap-1 cursor-pointer transition-all ${
            isSelected
              ? 'bg-primary text-white shadow-soft font-bold'
              : 'bg-surface-container hover:bg-surface-variant text-on-surface'
          }`}
        >
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-80">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]}
          </span>
          <span className="text-base font-semibold">{dayDate.getDate()}</span>
          {dayEvents.length > 0 && (
            <div className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-primary'}`} />
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <div className="flex gap-1.5 bg-white p-2 rounded-2xl border border-slate-100 shadow-soft">
          {weekDays}
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
          <h3 className="font-headline-md text-base font-bold text-on-surface flex items-center gap-1 font-epilogue">
            <span className="material-symbols-outlined text-primary text-lg">event_note</span>
            Agenda for {selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </h3>
          {renderAgendaList()}
        </div>
      </div>
    );
  };

  const renderDayView = () => {
    return (
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-soft flex flex-col gap-4">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <h3 className="font-headline-md text-base font-bold text-on-surface font-epilogue">
            {selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </h3>
          <div className="flex gap-2">
            <button
              onClick={handlePrevDay}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-outline hover:bg-slate-200"
            >
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
            <button
              onClick={handleNextDay}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-outline hover:bg-slate-200"
            >
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          </div>
        </div>

        {renderAgendaList()}
      </div>
    );
  };

  return (
    <div className="px-gutter pt-8 max-w-[1140px] mx-auto md:px-section-margin flex flex-col gap-6 animate-fade-in">
      {/* Header & Navigation View selectors */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h2 className="font-headline-md text-xl font-bold text-primary font-epilogue">
            {viewMode === 'month' ? `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}` : 'Study Calendar'}
          </h2>
          {viewMode === 'month' && (
            <div className="flex items-center gap-1 ml-2">
              <button
                onClick={handlePrevMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-variant transition-colors"
                aria-label="Previous Month"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">chevron_left</span>
              </button>
              <button
                onClick={handleNextMonth}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-variant transition-colors"
                aria-label="Next Month"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">chevron_right</span>
              </button>
            </div>
          )}
        </div>

        {/* View Switcher segment */}
        <div className="flex p-1 bg-surface-container rounded-full w-full md:w-auto self-start">
          <button
            onClick={() => setViewMode('day')}
            className={`flex-1 md:flex-none px-6 py-2 rounded-full font-label-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'day' ? 'bg-white text-primary shadow-sm' : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Day
          </button>
          <button
            onClick={() => setViewMode('week')}
            className={`flex-1 md:flex-none px-6 py-2 rounded-full font-label-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'week' ? 'bg-white text-primary shadow-sm' : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={`flex-1 md:flex-none px-6 py-2 rounded-full font-label-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'month' ? 'bg-white text-primary shadow-sm' : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          {viewMode === 'month' && (
            <>
              {/* Dynamic Calendar Grid */}
              <div className="bg-surface-container-lowest rounded-2xl shadow-soft p-4 border border-slate-100">
                {/* Days of Week Header */}
                <div className="grid grid-cols-7 gap-1 mb-2 text-center font-bold text-[10px] tracking-wider text-outline uppercase">
                  <div>S</div>
                  <div>M</div>
                  <div>T</div>
                  <div>W</div>
                  <div>T</div>
                  <div>F</div>
                  <div>S</div>
                </div>
                {/* Calendar Cells */}
                <div className="grid grid-cols-7 gap-1.5 md:gap-2 auto-rows-fr">
                  {renderMonthGrid()}
                </div>
              </div>

              {/* Agenda for Selected Day */}
              <div className="mt-2 bg-white rounded-2xl p-6 border border-slate-100 shadow-soft">
                <h3 className="font-headline-md text-base font-bold text-on-surface font-epilogue">
                  Agenda for {selectedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </h3>
                {renderAgendaList()}
              </div>
            </>
          )}

          {viewMode === 'week' && renderWeekView()}

          {viewMode === 'day' && renderDayView()}
        </>
      )}
    </div>
  );
}
