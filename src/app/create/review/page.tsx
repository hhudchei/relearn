'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, Note, CalendarEvent, Tag } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function CreateNoteReviewPage() {
  const router = useRouter();
  const { showToast, tags } = useAppShell();

  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');
  
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [time, setTime] = useState('09:00');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const [isEditingDate, setIsEditingDate] = useState(false);
  const [isEditingTime, setIsEditingTime] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load active notes
  useEffect(() => {
    const loadNotes = async () => {
      try {
        const allNotes = await db.notes.getAll();
        const activeNotes = allNotes.filter(n => !n.is_deleted);
        setNotes(activeNotes);
        
        if (activeNotes.length > 0) {
          // Pre-select first note
          const first = activeNotes[0];
          setSelectedNoteId(first.id);
          setTitle(`${first.title} Review`);
          setSelectedTags(first.tags);
          setDate(first.next_review_date !== 'N/A' ? first.next_review_date : new Date().toLocaleDateString('en-CA'));
          setDescription(`Review note: ${first.title}`);
        }
      } catch (e) {
        console.error('Error fetching notes for scheduler:', e);
      } finally {
        setLoading(false);
      }
    };
    loadNotes();
  }, []);

  // Update form fields when selected note changes
  const handleNoteChange = (noteId: string) => {
    setSelectedNoteId(noteId);
    const note = notes.find(n => n.id === noteId);
    if (note) {
      setTitle(`${note.title} Review`);
      setSelectedTags(note.tags);
      setDate(note.next_review_date !== 'N/A' ? note.next_review_date : new Date().toLocaleDateString('en-CA'));
      setDescription(`Review note: ${note.title}`);
    }
  };

  const handleToggleTag = (tagName: string) => {
    if (selectedTags.includes(tagName)) {
      setSelectedTags(selectedTags.filter((t) => t !== tagName));
    } else {
      setSelectedTags([...selectedTags, tagName]);
    }
  };

  const handleCreateReviewEvent = async () => {
    if (!selectedNoteId) {
      showToast('Please select a note to review', 'error');
      return;
    }
    if (!title.trim()) {
      showToast('Event title is required', 'error');
      return;
    }

    try {
      const newEvent: CalendarEvent = {
        id: `event-review-${Date.now()}`,
        title,
        type: 'review',
        date,
        time,
        tags: selectedTags,
        description,
        note_id: selectedNoteId,
        created_at: new Date().toISOString()
      };

      await db.events.save(newEvent);
      
      // Update note next review date if manually changed in scheduler
      const note = notes.find(n => n.id === selectedNoteId);
      if (note && note.next_review_date !== date) {
        await db.notes.save({
          ...note,
          next_review_date: date,
          updated_at: new Date().toISOString()
        });
      }

      showToast('Study review scheduled!', 'success');
      router.push('/schedule');
    } catch (e) {
      console.error('Error scheduling note review:', e);
      showToast('Failed to schedule review', 'error');
    }
  };

  const getFormattedDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-[calc(100vh-8rem)] bg-white rounded-3xl border border-slate-100 shadow-soft overflow-hidden flex flex-col relative pb-32 animate-fade-in my-4">
      {/* Form Content */}
      <div className="flex-grow overflow-y-auto px-6 py-6 flex flex-col gap-6">
        
        {/* Note Selector Box */}
        <section className="flex flex-col gap-2">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold" htmlFor="select-note">
            Select Note to Review
          </label>
          {notes.length === 0 ? (
            <div className="p-4 bg-error-container/20 text-error rounded-xl text-xs font-semibold flex items-center justify-between">
              <span>No notes found. Create a note first.</span>
              <button 
                onClick={() => router.push('/library/new-note?new=true')}
                className="underline hover:opacity-80"
              >
                Create Note
              </button>
            </div>
          ) : (
            <select
              id="select-note"
              className="w-full bg-surface-container-low text-on-surface font-body-md text-sm rounded-xl border-none px-4 py-3.5 focus:ring-2 focus:ring-primary focus:bg-surface-container-highest transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] outline-none"
              value={selectedNoteId}
              onChange={(e) => handleNoteChange(e.target.value)}
            >
              {notes.map((note) => (
                <option key={note.id} value={note.id}>
                  {note.title}
                </option>
              ))}
            </select>
          )}
        </section>

        {/* Title Input Area */}
        <section className="flex flex-col gap-2">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold" htmlFor="event-title">
            Event Title
          </label>
          <input
            className="w-full bg-surface-container-low text-on-surface font-body-md text-sm rounded-xl border-none px-4 py-4 focus:ring-2 focus:ring-primary focus:bg-surface-container-highest transition-all shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] outline-none"
            id="event-title"
            placeholder="e.g. Biology Review Session"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </section>

        {/* Event Type Toggle */}
        <section className="flex flex-col gap-3">
          <div className="flex bg-surface-container-low p-1 rounded-xl">
            <button
              onClick={() => router.push('/create/manual')}
              className="flex-grow py-2 rounded-lg text-on-surface-variant font-label-md text-xs hover:bg-surface-variant/50 transition-all cursor-pointer font-semibold"
              type="button"
            >
              Manual Event
            </button>
            <button
              className="flex-grow py-2 rounded-lg bg-white shadow-sm font-label-md text-xs text-primary font-bold transition-all cursor-pointer"
              type="button"
            >
              Note Review
            </button>
          </div>
        </section>

        {/* Date & Time Settings Card */}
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

        {/* Tags Selection preview */}
        <section className="flex flex-col gap-3 -mx-6 px-6">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold">Study Tags</label>
          <div className="flex gap-2.5 overflow-x-auto pb-2 pr-6">
            {tags.map((tag) => {
              const isSelected = selectedTags.includes(tag.name);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => handleToggleTag(tag.name)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-label-md text-xs whitespace-nowrap transition-all border cursor-pointer font-semibold ${
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container border-secondary/20 shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant border-transparent hover:bg-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{tag.icon}</span>
                  {tag.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Notes / Description */}
        <section className="flex flex-col gap-2">
          <label className="font-label-md text-xs text-on-surface-variant ml-1 font-semibold" htmlFor="event-desc">
            Notes / Description
          </label>
          <textarea
            className="w-full bg-surface-container-low text-on-surface font-body-md text-sm rounded-xl border-none px-4 py-3 focus:ring-2 focus:ring-primary focus:bg-surface-container-highest transition-all resize-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] outline-none"
            id="event-desc"
            placeholder="Add specific topics to review..."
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
          onClick={handleCreateReviewEvent}
          className="w-full bg-primary text-on-primary py-3.5 rounded-full font-label-md text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(60,90,170,0.2)] hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
          type="button"
          disabled={notes.length === 0}
        >
          Schedule Review
        </button>
      </div>
    </div>
  );
}
