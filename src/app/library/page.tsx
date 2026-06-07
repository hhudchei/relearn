'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db, Note, Tag } from '@/utils/db';
import { useAppShell } from '@/components/AppShell';

export default function LibraryPage() {
  const router = useRouter();
  const { showToast, tags } = useAppShell();

  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'all' | 'spaced' | 'one-off'>('all');
  const [loading, setLoading] = useState(true);

  // Scroll and shadow state for horizontal tags filter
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
  }, [tags, loading]);

  useEffect(() => {
    const loadNotes = async () => {
      try {
        const allNotes = await db.notes.getAll();
        setNotes(allNotes.filter(n => !n.is_deleted));
      } catch (e) {
        console.error('Error loading library notes:', e);
      } finally {
        setLoading(false);
      }
    };
    loadNotes();
  }, []);

  // Filter notes based on search query, selected tag, and selected type
  const filteredNotes = notes.filter((note) => {
    const matchesSearch =
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesTag = selectedTag ? note.tags.includes(selectedTag) : true;
    
    const noteType = note.scheduling_type || 'spaced';
    const matchesType = selectedType === 'all' ? true : noteType === selectedType;

    return matchesSearch && matchesTag && matchesType;
  });

  const getTagColorClass = (tagName: string) => {
    const normalized = tagName.toLowerCase();
    if (normalized === 'science' || normalized === 'biology') return 'bg-secondary-container/30 text-on-secondary-container';
    if (normalized === 'literature') return 'bg-tertiary-container/30 text-on-tertiary-container';
    if (normalized === 'math' || normalized === 'physics') return 'bg-primary-container/20 text-on-primary-container';
    return 'bg-surface-variant text-on-surface-variant';
  };

  const getTagIcon = (tagName: string) => {
    const normalized = tagName.toLowerCase();
    if (normalized === 'science' || normalized === 'biology') return 'eco';
    if (normalized === 'literature') return 'menu_book';
    if (normalized === 'math' || normalized === 'physics') return 'calculate';
    if (normalized === 'languages') return 'language';
    return 'local_offer';
  };

  const formatReviewDate = (dateStr: string) => {
    if (!dateStr || dateStr === 'N/A') {
      return <span className="text-secondary font-bold">Review: Completed</span>;
    }
    
    const parts = dateStr.split('-');
    if (parts.length !== 3) {
      return <span className="text-secondary font-bold">Review: Completed</span>;
    }
    
    const [year, month, day] = parts.map(Number);
    if (isNaN(year) || isNaN(month) || isNaN(day)) {
      return <span className="text-secondary font-bold">Review: Completed</span>;
    }
    
    const reviewDate = new Date(year, month - 1, day);
    if (isNaN(reviewDate.getTime())) {
      return <span className="text-secondary font-bold">Review: Completed</span>;
    }
    
    reviewDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = reviewDate.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return <span className="text-[#3c5aaa] font-bold">Review: Today</span>;
    } else if (diffDays === 1) {
      return <span className="text-primary font-semibold">Review: Tomorrow</span>;
    } else if (diffDays === -1) {
      return <span className="text-error font-bold">Review: Yesterday (Overdue)</span>;
    } else if (diffDays < -1) {
      return <span className="text-error font-bold">Review: {Math.abs(diffDays)} days overdue</span>;
    } else if (diffDays > 1 && diffDays <= 6) {
      return <span className="text-on-surface-variant font-medium">Review: in {diffDays} days</span>;
    } else {
      return (
        <span className="text-on-surface-variant font-medium">
          Review: {reviewDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      );
    }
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
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-6 animate-fade-in">
      {/* Page Header */}
      <div>
        <h2 className="font-headline-lg text-2xl font-bold text-primary font-epilogue">Library</h2>
        <p className="font-body-md text-sm text-on-surface-variant mt-1">Organize and search your study materials.</p>
      </div>

      {/* Search Input Bar */}
      <div className="relative w-full">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <span className="material-symbols-outlined text-outline">search</span>
        </div>
        <input
          className="w-full pl-12 pr-4 py-3.5 bg-surface-container-low text-on-surface text-sm border-0 border-b-2 border-transparent focus:ring-0 focus:border-primary rounded-xl transition-colors placeholder:text-outline-variant outline-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)]"
          type="text"
          placeholder="Search by title, topic, or content..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="absolute inset-y-0 right-0 pr-4 flex items-center text-outline hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-base">close</span>
          </button>
        )}
      </div>

      {/* Tags Filter List Scroll */}
      <div className="flex flex-col gap-2">
        <label className="font-label-md text-xs text-on-surface-variant pl-1 font-semibold">Filter by tag</label>
        <div className="relative -mx-gutter px-gutter">
          {/* Left Shadow Indicator */}
          {showLeftShadow && (
            <div className="absolute left-gutter top-0 bottom-2 w-10 bg-gradient-to-r from-background to-transparent pointer-events-none z-10 animate-fade-in" />
          )}
          {/* Right Shadow Indicator */}
          {showRightShadow && (
            <div className="absolute right-gutter top-0 bottom-2 w-10 bg-gradient-to-l from-background to-transparent pointer-events-none z-10 animate-fade-in" />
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
            className="flex gap-2.5 overflow-x-auto pb-2 custom-scrollbar"
          >
            {/* "All" Tag filter */}
            <button
              onClick={() => setSelectedTag(null)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-label-md text-sm whitespace-nowrap border transition-all cursor-pointer ${
                selectedTag === null
                  ? 'bg-primary text-on-primary border-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant border-transparent hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-base">apps</span>
              All Notes
            </button>

            {/* Dynamic Tags */}
            {tags.map((tag) => (
              <button
                key={tag.id}
                onClick={() => setSelectedTag(selectedTag === tag.name ? null : tag.name)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-label-md text-sm whitespace-nowrap border transition-all cursor-pointer ${
                  selectedTag === tag.name
                    ? 'bg-primary text-on-primary border-primary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant border-transparent hover:bg-surface-container-high'
                }`}
              >
                <span className="material-symbols-outlined text-base">{tag.icon}</span>
                {tag.name}
              </button>
            ))}
            
            <button
              onClick={() => router.push('/tags')}
              className="flex items-center gap-1 px-4 py-2 text-primary hover:bg-primary/5 rounded-full border border-dashed border-primary font-label-md text-sm whitespace-nowrap cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">add</span>
              Manage Tags
            </button>
          </div>
        </div>
      </div>

      {/* Note Type Filter Switcher */}
      <div className="flex flex-col gap-2">
        <label className="font-label-md text-xs text-on-surface-variant pl-1 font-semibold">Filter by type</label>
        <div className="flex p-1 bg-surface-container rounded-xl self-start">
          <button
            onClick={() => setSelectedType('all')}
            className={`px-4 py-1.5 rounded-lg font-label-md text-xs font-semibold transition-all cursor-pointer ${
              selectedType === 'all'
                ? 'bg-white text-primary shadow-sm font-bold'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            All Types
          </button>
          <button
            onClick={() => setSelectedType('spaced')}
            className={`px-4 py-1.5 rounded-lg font-label-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedType === 'spaced'
                ? 'bg-white text-primary shadow-sm font-bold'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-xs">sync</span>
            Spaced Repetition
          </button>
          <button
            onClick={() => setSelectedType('one-off')}
            className={`px-4 py-1.5 rounded-lg font-label-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedType === 'one-off'
                ? 'bg-white text-primary shadow-sm font-bold'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-xs">sticky_note_2</span>
            One-off Review
          </button>
        </div>
      </div>

      {/* Results Stats */}
      <div className="flex justify-between items-center px-1 text-xs text-on-surface-variant font-semibold">
        <span>{filteredNotes.length} {filteredNotes.length === 1 ? 'Note' : 'Notes'} found</span>
        <button
          onClick={() => {
            router.push('/create/manual');
          }}
          className="text-primary hover:underline flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-base">add_circle</span> Add New Note
        </button>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-12 text-center border border-dashed border-outline-variant shadow-soft flex flex-col items-center justify-center gap-4">
          <span className="material-symbols-outlined text-5xl text-outline-variant">menu_book</span>
          <div>
            <h4 className="font-headline-md text-lg font-semibold text-on-surface">No notes found</h4>
            <p className="text-on-surface-variant text-sm mt-1">Try resetting your search query or tag filters, or write a new note.</p>
          </div>
          {(searchQuery || selectedTag || selectedType !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedTag(null);
                setSelectedType('all');
              }}
              className="px-6 py-2.5 bg-surface-container text-on-surface rounded-full text-sm font-semibold border border-slate-200"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-card-gap">
          {filteredNotes.map((note) => {
            const primaryTag = note.tags[0] || 'Uncategorized';
            return (
              <article
                key={note.id}
                onClick={() => router.push(`/library/${note.id}`)}
                className="bg-surface-container-lowest hover:bg-surface-container-lowest/80 rounded-2xl p-6 flex flex-col gap-4 shadow-soft border border-surface-container hover:border-primary/20 transition-all cursor-pointer group"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-outline font-bold font-epilogue uppercase tracking-wider">
                      {new Date(note.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 font-bold ${
                      (note.scheduling_type || 'spaced') === 'spaced'
                        ? 'bg-primary-container/30 text-primary'
                        : 'bg-tertiary-container/30 text-tertiary'
                    }`}>
                      <span className="material-symbols-outlined text-[12px] font-bold">
                        {(note.scheduling_type || 'spaced') === 'spaced' ? 'sync' : 'sticky_note_2'}
                      </span>
                      {(note.scheduling_type || 'spaced') === 'spaced' ? 'Spaced' : 'One-off'}
                    </span>
                  </div>
                  {(() => {
                    const styleDetails = getTagStyleDetails(primaryTag);
                    return (
                      <span 
                        style={styleDetails.style}
                        className={`font-label-sm text-xs px-2.5 py-1 rounded-full flex items-center gap-1 font-semibold ${styleDetails.className}`}
                      >
                        <span className="material-symbols-outlined text-xs">{styleDetails.icon}</span>
                        {primaryTag}
                      </span>
                    );
                  })()}
                </div>

                <div className="flex flex-col gap-1.5 flex-grow">
                  <h3 className="font-headline-md text-lg font-bold text-on-surface group-hover:text-primary transition-colors font-epilogue leading-snug">
                    {note.title}
                  </h3>
                  <p className="font-body-md text-xs text-on-surface-variant font-semibold">
                    {note.subtitle}
                  </p>
                  <p 
                    className="text-sm text-on-surface-variant opacity-80 mt-2 line-clamp-3 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: note.content.replace(/<[^>]*>/g, '') }}
                  />
                </div>

                <div className="pt-3 border-t border-outline-variant/20 flex items-center justify-between text-xs text-on-surface-variant font-semibold">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">calendar_today</span>
                    {formatReviewDate(note.next_review_date)}
                  </span>
                  <span className="flex items-center gap-1 uppercase tracking-wider text-[10px] bg-slate-100 px-2 py-0.5 rounded text-outline font-bold">
                    {note.difficulty}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
