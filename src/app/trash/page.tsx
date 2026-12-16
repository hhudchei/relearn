'use client';

import React, { useState, useEffect } from 'react';
import { db, Note } from '@/utils/db';
import { formatDisplayDate } from '@/utils/dateTime';
import { useAppShell } from '@/components/AppShell';

export default function TrashCanPage() {
  const { showToast } = useAppShell();
  const [deletedNotes, setDeletedNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDeletedNotes = async () => {
    try {
      const trash = await db.notes.getDeleted();
      setDeletedNotes(trash);
    } catch (e) {
      console.error('Error fetching trash notes:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const trash = await db.notes.getDeleted();
        if (active) setDeletedNotes(trash);
      } catch (e) {
        console.error('Error fetching trash notes:', e);
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleRestore = async (id: string, title: string) => {
    try {
      await db.notes.restore(id);
      showToast(`Restored note: ${title}`, 'success');
      await loadDeletedNotes();
    } catch (e) {
      console.error('Error restoring note:', e);
      showToast('Failed to restore note', 'error');
    }
  };

  const handleEmptyTrash = async () => {
    if (deletedNotes.length === 0) return;
    
    const confirm = window.confirm('Are you sure you want to permanently delete all items in the Trash Can? This action cannot be undone.');
    if (!confirm) return;

    try {
      await db.notes.emptyTrash();
      showToast('Trash Can emptied', 'info');
      await loadDeletedNotes();
    } catch (e) {
      console.error('Error emptying trash:', e);
      showToast('Failed to empty trash', 'error');
    }
  };

  const getFormattedDate = (dateStr: string | null) =>
    formatDisplayDate(dateStr, { month: 'short', day: 'numeric' }, 'Recently');

  return (
    <div className="max-w-[1140px] mx-auto px-gutter py-8 flex flex-col gap-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-headline-lg text-2xl font-bold text-primary font-epilogue">Trash Can</h2>
          <p className="font-body-md text-sm text-on-surface-variant mt-1">Items here will be permanently deleted after 30 days.</p>
        </div>
        
        {deletedNotes.length > 0 && (
          <button
            onClick={handleEmptyTrash}
            className="flex items-center gap-2 px-6 py-3 bg-error text-on-error rounded-full font-label-md text-xs font-semibold hover:opacity-90 active:scale-95 transition-all shadow-md shadow-error/15 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">delete_sweep</span>
            Empty Trash
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : deletedNotes.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white border border-dashed border-slate-200 rounded-2xl p-8 shadow-soft gap-3">
          <span className="material-symbols-outlined text-5xl text-outline-variant">auto_delete</span>
          <h3 className="font-headline-md text-base font-semibold text-on-surface font-epilogue">Your trash is empty</h3>
          <p className="text-xs text-on-surface-variant max-w-xs mt-1">
            Deleted notes will appear here for a short time before they are gone forever.
          </p>
        </div>
      ) : (
        /* Trash Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-card-gap">
          {deletedNotes.map((note) => (
            <div
              key={note.id}
              className="bg-white p-6 rounded-2xl border border-slate-100 shadow-soft hover:shadow-md transition-shadow relative overflow-hidden group"
            >
              <div className="flex justify-end mb-4">
                <span className="font-label-sm text-[10px] font-semibold text-on-surface-variant bg-slate-100 px-3 py-1 rounded-full">
                  Deleted {getFormattedDate(note.deleted_at)}
                </span>
              </div>
              
              <h3 className="font-headline-md text-base font-bold text-on-surface mb-6 font-epilogue leading-snug group-hover:text-primary transition-colors">
                {note.title}
              </h3>
              
              <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                <button
                  onClick={() => handleRestore(note.id, note.title)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-primary/5 text-primary font-semibold text-xs hover:bg-primary/10 active:scale-95 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">restore</span>
                  Restore
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
