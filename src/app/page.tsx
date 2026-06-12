'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, Note, CalendarEvent } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

const STUDY_QUOTES = [
  { text: "The beautiful thing about learning is that nobody can take it away from you.", author: "B.B. King" },
  { text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" },
  { text: "Education is the passport to the future, for tomorrow belongs to those who prepare for it today.", author: "Malcolm X" },
  { text: "The capacity to learn is a gift; the ability to learn is a skill; the willingness to learn is a choice.", author: "Brian Herbert" },
  { text: "Tell me and I forget. Teach me and I remember. Involve me and I learn.", author: "Benjamin Franklin" },
  { text: "Learning never exhausts the mind.", author: "Leonardo da Vinci" },
  { text: "Develop a passion for learning. If you do, you will never cease to grow.", author: "Anthony J. D'Angelo" },
  { text: "It is not that I'm so smart. But I stay with the questions much longer.", author: "Albert Einstein" },
  { text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { text: "The mind is not a vessel to be filled, but a fire to be kindled.", author: "Plutarch" },
  { text: "Change is the end result of all true learning.", author: "Leo Buscaglia" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" }
];

export default function DashboardPage() {
  const router = useRouter();
  const { showToast, tags } = useAppShell();
  const [dueNotes, setDueNotes] = useState<Note[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [quote, setQuote] = useState({ text: '', author: '' });
  const [loading, setLoading] = useState(true);

  // Check auth status on load, fetch notes and events, and pick a random quote
  useEffect(() => {
    const mode = localStorage.getItem('relearn_storage_mode');
    if (!mode) {
      router.push('/login');
      return;
    }

    // Pick a random quote
    const randomIdx = Math.floor(Math.random() * STUDY_QUOTES.length);
    setQuote(STUDY_QUOTES[randomIdx]);

    const loadData = async () => {
      try {
        const allNotes = await db.notes.getAll();
        const allEvents = await db.events.getAll();
        const todayStr = new Date().toLocaleDateString('en-CA');
        
        // Due notes are those where next_review_date is <= today
        const filtered = allNotes.filter(
          (note) => note.next_review_date <= todayStr && !note.is_deleted
        );
        
        setDueNotes(filtered);
        setEvents(allEvents);
      } catch (e) {
        console.error('Error loading dashboard data:', e);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [router]);

  const handleShareQuote = () => {
    const currentQuoteText = quote.text || STUDY_QUOTES[0].text;
    const currentQuoteAuthor = quote.author || STUDY_QUOTES[0].author;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`"${currentQuoteText}" - ${currentQuoteAuthor}`);
      showToast('Quote copied to clipboard!', 'success');
    } else {
      showToast('Sharing not supported on this device', 'error');
    }
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    const [hourStr, minStr] = timeStr.split(':');
    const hour = parseInt(hourStr);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minStr} ${ampm}`;
  };

  const getDueStatus = (note: Note) => {
    const dateStr = note.next_review_date;
    if (!dateStr || dateStr === 'N/A') return 'No review scheduled';
    
    const [year, month, day] = dateStr.split('-').map(Number);
    const reviewDate = new Date(year, month - 1, day);
    reviewDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = reviewDate.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    // Find if there is an event scheduled for this note on the scheduled date
    const noteEvent = events.find(
      (e) => e.note_id === note.id && e.date === dateStr && e.type === 'review'
    );
    const timeStr = noteEvent ? ` at ${formatTime(noteEvent.time)}` : '';

    if (diffDays === 0) {
      return (
        <span className="text-[#3c5aaa] font-semibold flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          Due: Today{timeStr}
        </span>
      );
    } else if (diffDays === -1) {
      return (
        <span className="text-error font-semibold flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">warning</span>
          Due: Yesterday (Overdue){timeStr}
        </span>
      );
    } else if (diffDays < -1) {
      return (
        <span className="text-error font-semibold flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">warning</span>
          Due: {Math.abs(diffDays)} days overdue{timeStr}
        </span>
      );
    } else {
      return (
        <span className="font-semibold flex items-center gap-1 text-on-surface-variant">
          <span className="material-symbols-outlined text-[14px]">calendar_today</span>
          Due: {reviewDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{timeStr}
        </span>
      );
    }
  };

  const handleCardClick = (id: string) => {
    router.push(`/library/${id}`);
  };

  const handleMarkAsDone = async (note: Note, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const dateStr = note.next_review_date;
      const noteEvent = events.find(
        (ev) => ev.note_id === note.id && ev.date === dateStr && ev.type === 'review'
      );

      if (noteEvent) {
        const updatedEvent = { ...noteEvent, completed: true };
        await db.events.save(updatedEvent);
        
        const updatedEventsList = events.map(ev => ev.id === noteEvent.id ? updatedEvent : ev);
        setEvents(updatedEventsList);
        
        const noteEventsAll = updatedEventsList.filter(ev => ev.note_id === note.id && ev.type === 'review');
        const uncompletedNoteEvents = noteEventsAll
          .filter(ev => !ev.completed)
          .sort((a, b) => a.date.localeCompare(b.date));
          
        const nextReviewDate = uncompletedNoteEvents.length > 0 ? uncompletedNoteEvents[0].date : 'N/A';
        
        const updatedNote = { ...note, next_review_date: nextReviewDate };
        await db.notes.save(updatedNote);
      } else {
        const updatedNote = { ...note, next_review_date: 'N/A' };
        await db.notes.save(updatedNote);
      }
      
      const allNotes = await db.notes.getAll();
      const todayStr = new Date().toLocaleDateString('en-CA');
      const filtered = allNotes.filter(
        (n) => n.next_review_date <= todayStr && !n.is_deleted
      );
      setDueNotes(filtered);
      
      showToast('Review marked as done!', 'success');
    } catch (err) {
      console.error('Error marking as done:', err);
      showToast('Failed to mark as done', 'error');
    }
  };

  const getCardStyle = (note: Note) => {
    const primaryTag = note.tags[0];
    if (primaryTag) {
      const matchedTag = tags.find(t => t.name.toLowerCase() === primaryTag.toLowerCase());
      if (matchedTag) {
        const colorVal = matchedTag.color;
        if (colorVal.startsWith('#')) {
          return {
            style: {
              backgroundColor: `${colorVal}14`, // ~8% opacity background
              borderColor: `${colorVal}33`,     // ~20% opacity border
              color: colorVal
            },
            className: 'border'
          };
        }
        
        switch (colorVal) {
          case 'primary': return { className: 'bg-[#3c5aaa]/10 text-[#3c5aaa] border-[#3c5aaa]/20 border' };
          case 'secondary': return { className: 'bg-[#49654d]/10 text-[#49654d] border-[#49654d]/20 border' };
          case 'tertiary': return { className: 'bg-[#715c00]/10 text-[#715c00] border-[#715c00]/20 border' };
          case 'outline': return { className: 'bg-[#747682]/10 text-[#747682] border-[#747682]/20 border' };
          case 'error': return { className: 'bg-[#ba1a1a]/10 text-[#ba1a1a] border-[#ba1a1a]/20 border' };
          default: return { className: 'bg-surface-container-high text-on-surface' };
        }
      }
    }
    return { className: 'bg-surface-container-high text-on-surface' };
  };

  const getTagStyleDetails = (tagName: string) => {
    const matchedTag = tags.find(t => t.name.toLowerCase() === tagName.toLowerCase());
    if (matchedTag) {
      const colorVal = matchedTag.color;
      const icon = matchedTag.icon || 'local_offer';
      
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
      icon: 'local_offer'
    };
  };

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-8 animate-fade-in">
      {/* Motivational Quote Section */}
      <section className="w-full relative">
        <div className="w-full bg-surface-container-lowest rounded-[1.5rem] shadow-soft p-8 flex flex-col justify-center items-center text-center relative overflow-hidden border border-white/50 backdrop-blur-xl">
          {/* Decorative Blur Orbs in background */}
          <div className="absolute -top-24 -left-24 w-64 h-64 bg-primary-fixed/30 rounded-full blur-3xl z-0 pointer-events-none"></div>
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-secondary-fixed/30 rounded-full blur-3xl z-0 pointer-events-none"></div>
          
          <div className="z-10 flex flex-col items-center gap-4 max-w-2xl">
            <span className="material-symbols-outlined text-primary-container text-4xl icon-fill">format_quote</span>
            <h2 className="font-headline-lg text-2xl text-on-surface-variant leading-snug font-semibold font-epilogue">
              &quot;{quote.text || STUDY_QUOTES[0].text}&quot;
            </h2>
            <p className="font-label-md text-label-md text-outline uppercase tracking-widest text-xs font-semibold">
              {quote.author || STUDY_QUOTES[0].author}
            </p>
            <button
              onClick={handleShareQuote}
              className="mt-2 px-6 py-2.5 bg-surface-container rounded-full text-on-surface font-label-md text-sm flex items-center gap-2 hover:bg-surface-container-high transition-colors active:scale-95 shadow-sm border border-slate-100"
            >
              <span className="material-symbols-outlined text-sm">share</span> Share Quote
            </button>
          </div>
        </div>
      </section>

      {/* Daily Review Section (Bento Grid) */}
      <section className="w-full flex flex-col gap-6">
        <div className="flex justify-between items-end px-2">
          <h3 className="font-headline-md text-xl font-bold text-on-background font-epilogue">Daily Review</h3>
          <button
            onClick={() => router.push('/library')}
            className="font-label-sm text-xs text-primary hover:text-primary-fixed-variant transition-colors flex items-center gap-1 font-semibold"
          >
            View All <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-48">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : dueNotes.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-dashed border-outline-variant shadow-soft flex flex-col items-center justify-center gap-4">
            <span className="material-symbols-outlined text-5xl text-secondary icon-fill">check_circle</span>
            <div>
              <h4 className="font-headline-md text-lg font-semibold text-on-surface">All caught up!</h4>
              <p className="text-on-surface-variant text-sm mt-1">No reviews due today. Feel free to explore your library or add new notes.</p>
            </div>
            <button
              onClick={() => router.push('/library')}
              className="px-6 py-2.5 bg-primary text-on-primary rounded-full text-sm font-semibold active:scale-95 transition-transform"
            >
              Go to Library
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-card-gap">
            {dueNotes.map((note, index) => {
              // Standard Grid Classes for visual hierarchy
              const cardStyle = getCardStyle(note);
              let layoutClass = '';
              
              // Emphasize the second card on desktop (col-span-2) if there are multiple notes
              if (index === 1 && dueNotes.length > 2) {
                layoutClass += ' md:col-span-2';
              }
              
              // Emphasize the third card (row-span-2)
              if (index === 2 && dueNotes.length > 3) {
                layoutClass += ' md:row-span-2';
              }

              const primaryTag = note.tags[0] || 'Uncategorized';
              const cardBgClass = cardStyle.style?.backgroundColor;

              return (
                <article
                  key={note.id}
                  onClick={() => handleCardClick(note.id)}
                  className={`${cardStyle.className} ${layoutClass} rounded-2xl p-6 flex flex-col gap-4 shadow-soft hover:-translate-y-1 transition-transform cursor-pointer relative overflow-hidden group`}
                  style={cardStyle.style}
                >
                  <div className="flex justify-between items-start z-10">
                    <span className="material-symbols-outlined p-2 rounded-lg" style={{ backgroundColor: cardBgClass ? `${cardBgClass}80` : 'rgba(255,255,255,0.4)' }}>
                      {note.difficulty === 'easy' ? 'sentiment_very_satisfied' : note.difficulty === 'hard' ? 'sentiment_dissatisfied' : 'sentiment_satisfied'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleMarkAsDone(note, e)}
                        className="w-7 h-7 rounded-full flex items-center justify-center border-2 border-slate-200 hover:border-secondary hover:text-secondary text-transparent transition-all cursor-pointer bg-white/50 backdrop-blur-sm shadow-sm"
                        title="Mark as done"
                      >
                        <span className="material-symbols-outlined text-base font-bold">check</span>
                      </button>
                      {(() => {
                        const styleDetails = getTagStyleDetails(primaryTag);
                        return (
                          <span 
                            style={styleDetails.style}
                            className={`font-label-sm text-xs px-3 py-1 rounded-full flex items-center gap-1 font-semibold ${styleDetails.className}`}
                          >
                            <span className="material-symbols-outlined text-xs">{styleDetails.icon}</span>
                            {primaryTag}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="z-10 mt-2 flex-grow flex flex-col justify-between">
                    <div>
                      <h4 className="font-headline-md text-lg font-bold font-epilogue mb-2">{note.title}</h4>
                      <p 
                        className="text-sm opacity-85 line-clamp-3 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: note.content.replace(/<[^>]*>/g, '').substring(0, 180) + '...' }}
                      />
                    </div>
                    
                    <div className="mt-4 flex items-center justify-between text-xs opacity-85">
                      {getDueStatus(note)}
                      <span className="flex items-center gap-1 opacity-75">
                        <span className="material-symbols-outlined text-xs">history</span>
                        {note.repetitions} reviews
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
