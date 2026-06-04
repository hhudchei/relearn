'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, Note } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function DashboardPage() {
  const router = useRouter();
  const { showToast } = useAppShell();
  const [dueNotes, setDueNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  // Quote details
  const quoteText = "The beautiful thing about learning is that nobody can take it away from you.";
  const quoteAuthor = "B.B. King";

  // Check auth status on load and fetch notes
  useEffect(() => {
    const mode = localStorage.getItem('relearn_storage_mode');
    if (!mode) {
      router.push('/login');
      return;
    }

    const loadNotes = async () => {
      try {
        const allNotes = await db.notes.getAll();
        const todayStr = new Date().toLocaleDateString('en-CA');
        
        // Due notes are those where next_review_date is <= today
        const filtered = allNotes.filter(
          (note) => note.next_review_date <= todayStr && !note.is_deleted
        );
        
        setDueNotes(filtered);
      } catch (e) {
        console.error('Error loading dashboard notes:', e);
      } finally {
        setLoading(false);
      }
    };

    loadNotes();
  }, [router]);

  const handleShareQuote = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`"${quoteText}" - ${quoteAuthor}`);
      showToast('Quote copied to clipboard!', 'success');
    } else {
      showToast('Sharing not supported on this device', 'error');
    }
  };

  const handleCardClick = (id: string) => {
    router.push(`/library/${id}`);
  };

  const getTagColorClass = (tagName: string) => {
    // Return background colors matching the tags
    const normalized = tagName.toLowerCase();
    if (normalized === 'science' || normalized === 'biology') return 'bg-white/30 text-on-secondary-container';
    if (normalized === 'literature') return 'bg-white/30 text-on-tertiary-container';
    if (normalized === 'math' || normalized === 'physics') return 'bg-white/30 text-on-primary-container';
    return 'bg-surface-variant text-on-surface-variant';
  };

  const getCardColorClass = (note: Note) => {
    // Assign colors based on first tag or difficulty
    const firstTag = note.tags[0]?.toLowerCase() || '';
    if (firstTag === 'science' || firstTag === 'biology') return 'bg-secondary-container text-on-secondary-container';
    if (firstTag === 'literature') return 'bg-tertiary-container/30 text-on-tertiary-container';
    if (firstTag === 'math' || firstTag === 'physics') return 'bg-primary-container/20 text-on-primary-container border border-primary-container/30';
    return 'bg-surface-container-high text-on-surface';
  };

  const getTagIcon = (tagName: string) => {
    const normalized = tagName.toLowerCase();
    if (normalized === 'science' || normalized === 'biology') return 'eco';
    if (normalized === 'literature') return 'menu_book';
    if (normalized === 'math' || normalized === 'physics') return 'calculate';
    if (normalized === 'languages') return 'language';
    return 'local_offer';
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
              &quot;{quoteText}&quot;
            </h2>
            <p className="font-label-md text-label-md text-outline uppercase tracking-widest text-xs font-semibold">
              {quoteAuthor}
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
              let gridClass = getCardColorClass(note);
              
              // Emphasize the second card on desktop (col-span-2) if there are multiple notes
              if (index === 1 && dueNotes.length > 2) {
                gridClass += ' md:col-span-2';
              }
              
              // Emphasize the third card (row-span-2)
              if (index === 2 && dueNotes.length > 3) {
                gridClass += ' md:row-span-2';
              }

              const primaryTag = note.tags[0] || 'Uncategorized';

              return (
                <article
                  key={note.id}
                  onClick={() => handleCardClick(note.id)}
                  className={`${gridClass} rounded-2xl p-6 flex flex-col gap-4 shadow-soft hover:-translate-y-1 transition-transform cursor-pointer relative overflow-hidden group`}
                >
                  <div className="flex justify-between items-start z-10">
                    <span className={`material-symbols-outlined p-2 rounded-lg ${
                      gridClass.includes('bg-secondary-container') ? 'bg-white/40' : 
                      gridClass.includes('bg-tertiary-container') ? 'bg-white/40' :
                      gridClass.includes('bg-primary-container') ? 'bg-white/40' : 'bg-surface-variant'
                    }`}>
                      {note.difficulty === 'easy' ? 'sentiment_very_satisfied' : note.difficulty === 'hard' ? 'sentiment_dissatisfied' : 'sentiment_satisfied'}
                    </span>
                    <span className={`font-label-sm text-xs px-3 py-1 rounded-full flex items-center gap-1 font-semibold ${getTagColorClass(primaryTag)}`}>
                      <span className="material-symbols-outlined text-xs">{getTagIcon(primaryTag)}</span>
                      {primaryTag}
                    </span>
                  </div>

                  <div className="z-10 mt-2 flex-grow flex flex-col justify-between">
                    <div>
                      <h4 className="font-headline-md text-lg font-bold font-epilogue mb-2">{note.title}</h4>
                      <p 
                        className="text-sm opacity-85 line-clamp-3 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: note.content.replace(/<[^>]*>/g, '').substring(0, 180) + '...' }}
                      />
                    </div>
                    
                    <div className="mt-4 flex items-center justify-between text-xs opacity-75">
                      <span>Due: Today</span>
                      <span className="flex items-center gap-1">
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
