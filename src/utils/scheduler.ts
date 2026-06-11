/**
 * Ebbinghaus Forgetting Curve Scheduling Algorithm
 *
 * R(t) = e^(-t / S)
 *   R = retention after t days with stability S
 *   t = days elapsed since last review
 *   S = stability (how fast memory decays)
 *
 * Next review is triggered when R drops to target_retention:
 *   interval = S × ln(1 / target_retention)
 *
 * Stability grows after each successful recall:
 *   S_new = S_old × GROWTH_MULTIPLIER
 */

import { db, UserRoutine, SpecialFreeTime, CalendarEvent } from './db';

// ==========================================
// 1. ALGORITHM CONSTANTS
// ==========================================

export const SCHEDULER_CONFIG = {
  // Default target retention (80% = review when you've forgotten ~20%)
  DEFAULT_TARGET_RETENTION: 0.80,

  // Initial stability values (days) per difficulty
  INITIAL_STABILITY: {
    easy:   2.0,
    medium: 1.0,
    hard:   0.5,
  },

  // How much stability grows per successful review
  STABILITY_GROWTH: {
    easy:   4.0,
    medium: 3.0,
    hard:   2.0,
  },

  // Kept for backward compat (stats page reads easeFactor)
  DEFAULT_EASE_FACTOR: 2.5,
  MIN_EASE_FACTOR: 1.3,
};

// ==========================================
// 2. TYPES
// ==========================================

export interface SchedulingState {
  repetitions: number;
  easeFactor: number;      // kept for DB compat; maps to stability internally
  previousInterval: number;
}

export interface SchedulingResult {
  repetitions: number;
  easeFactor: number;      // DB-stored stability proxy
  nextInterval: number;
  nextReviewDate: Date;
}

// ==========================================
// 3. CORE INTERVAL CALCULATOR
// ==========================================

/**
 * Computes a forgetting-curve interval list for `count` reviews.
 * Returns intervals in days.
 */
export function getForgettingCurveIntervals(
  difficulty: 'easy' | 'medium' | 'hard',
  count: number = 5,
  targetRetention: number = SCHEDULER_CONFIG.DEFAULT_TARGET_RETENTION
): number[] {
  const intervals: number[] = [];
  let S = SCHEDULER_CONFIG.INITIAL_STABILITY[difficulty];
  const growth = SCHEDULER_CONFIG.STABILITY_GROWTH[difficulty];
  const factor = Math.log(1 / targetRetention); // e.g. ln(1/0.8) ≈ 0.2231

  for (let i = 0; i < count; i++) {
    const interval = Math.max(1, Math.round(S * factor));
    intervals.push(interval);
    S = S * growth; // stability grows exponentially
  }
  return intervals;
}

/**
 * Calculates the next review for a single note state (used on save).
 * Keeps the same API as the old SM-2 function.
 */
export function calculateNextReview(
  difficulty: 'easy' | 'medium' | 'hard',
  currentState: SchedulingState = {
    repetitions: 0,
    easeFactor: SCHEDULER_CONFIG.DEFAULT_EASE_FACTOR,
    previousInterval: 0,
  },
  targetRetention: number = SCHEDULER_CONFIG.DEFAULT_TARGET_RETENTION
): SchedulingResult {
  const { repetitions } = currentState;

  // Derive stability from repetition count
  let S = SCHEDULER_CONFIG.INITIAL_STABILITY[difficulty];
  const growth = SCHEDULER_CONFIG.STABILITY_GROWTH[difficulty];
  for (let i = 0; i < repetitions; i++) {
    S *= growth;
  }

  const factor = Math.log(1 / targetRetention);
  const nextInterval = Math.max(1, Math.round(S * factor));

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + nextInterval);
  nextReviewDate.setHours(0, 0, 0, 0);

  // Store stability as easeFactor for DB compat (rounded to 2 dp)
  const easeFactor = Math.round(S * 100) / 100;

  return {
    repetitions: repetitions + 1,
    easeFactor,
    nextInterval,
    nextReviewDate,
  };
}

// ==========================================
// 4. MILESTONE HELPERS
// ==========================================

/**
 * Preview calendar: next N review dates starting from startDate.
 */
export function getPreviewMilestones(
  difficulty: 'easy' | 'medium' | 'hard',
  startDate: Date = new Date(),
  targetRetention: number = SCHEDULER_CONFIG.DEFAULT_TARGET_RETENTION
): Date[] {
  const intervals = getForgettingCurveIntervals(difficulty, 5, targetRetention);
  const milestones: Date[] = [];
  let cursor = new Date(startDate);
  cursor.setHours(0, 0, 0, 0);

  for (const interval of intervals) {
    const d = new Date(cursor);
    d.setDate(d.getDate() + interval);
    d.setHours(0, 0, 0, 0);
    milestones.push(d);
    cursor = d;
  }
  return milestones;
}

/**
 * Backward planning: distribute 5 milestones between startDate and deadlineDate
 * while preserving the forgetting curve shape.
 */
export function getBackwardMilestones(
  difficulty: 'easy' | 'medium' | 'hard',
  deadlineDate: Date,
  startDate: Date = new Date(),
  targetRetention: number = SCHEDULER_CONFIG.DEFAULT_TARGET_RETENTION
): Date[] {
  const s = new Date(startDate);
  const d = new Date(deadlineDate);
  s.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);

  const oneDay = 86400000;
  const T = Math.round((d.getTime() - s.getTime()) / oneDay);
  if (T <= 1) return getPreviewMilestones(difficulty, s, targetRetention);

  const forward = getPreviewMilestones(difficulty, s, targetRetention);
  const uMax = Math.round((forward[4].getTime() - s.getTime()) / oneDay);

  const scaled: Date[] = [];
  let prev = 0;
  for (let i = 0; i < 5; i++) {
    const uI = Math.round((forward[i].getTime() - s.getTime()) / oneDay);
    let offset = Math.round((uI * (T - 1)) / uMax);
    if (offset <= prev) offset = prev + 1;
    if (offset > T) offset = T;
    prev = offset;
    const md = new Date(s);
    md.setDate(md.getDate() + offset);
    md.setHours(0, 0, 0, 0);
    scaled.push(md);
  }
  return scaled;
}

// ==========================================
// 5. TIME-AWARE SCHEDULING HELPERS
// ==========================================

/** Weekday names used by UserRoutine */
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Helper to parse HH:MM to total minutes
 */
function parseTime(t: string): number {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Helper to format minutes to HH:MM
 */
function formatTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Returns available free time blocks on a given date,
 * after subtracting already-booked review events.
 */
export function getAvailableTimeBlocks(
  date: Date,
  routines: UserRoutine[],
  specials: SpecialFreeTime[],
  bookedEvents: CalendarEvent[],
  reviewDurationMinutes: number = 20
): { start: number, end: number }[] {
  const dateStr = date.toLocaleDateString('en-CA');
  const dayName = DAY_NAMES[date.getDay()];
  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
  const isWeekday = !isWeekend;

  let blocks: { start: number, end: number }[] = [];

  // 1. Gather raw blocks from routines
  for (const r of routines) {
    const applies =
      r.dayOfWeek === 'Every Day' ||
      r.dayOfWeek === dayName ||
      (r.dayOfWeek === 'Weekdays' && isWeekday) ||
      (r.dayOfWeek === 'Weekends' && isWeekend) ||
      (r.dayOfWeek === 'Mondays & Wednesdays' && (dayName === 'Monday' || dayName === 'Wednesday')) ||
      (r.dayOfWeek === 'Tuesdays & Thursdays' && (dayName === 'Tuesday' || dayName === 'Thursday'));

    if (applies) {
      blocks.push({ start: parseTime(r.startTime), end: parseTime(r.endTime) });
    }
  }

  // 2. Gather raw blocks from specials
  for (const sp of specials) {
    if (sp.date === dateStr) {
      blocks.push({ start: parseTime(sp.startTime), end: parseTime(sp.endTime) });
    }
  }

  // 3. Merge overlapping blocks
  blocks.sort((a, b) => a.start - b.start);
  const merged: { start: number, end: number }[] = [];
  for (const b of blocks) {
    if (merged.length === 0) {
      merged.push(b);
    } else {
      const last = merged[merged.length - 1];
      if (b.start <= last.end) {
        last.end = Math.max(last.end, b.end);
      } else {
        merged.push(b);
      }
    }
  }

  // 4. Subtract booked events
  const booked = bookedEvents.filter(e => e.date === dateStr && e.type === 'review' && !e.completed);
  for (const e of booked) {
    if (!e.time) continue;
    const eStart = parseTime(e.time);
    const eEnd = eStart + reviewDurationMinutes;

    // split blocks
    const newMerged: { start: number, end: number }[] = [];
    for (const m of merged) {
      if (eEnd <= m.start || eStart >= m.end) {
        newMerged.push(m); // no overlap
      } else {
        if (eStart > m.start) newMerged.push({ start: m.start, end: eStart });
        if (eEnd < m.end) newMerged.push({ start: eEnd, end: m.end });
      }
    }
    merged.length = 0;
    merged.push(...newMerged);
  }

  // 5. Filter out blocks smaller than duration
  return merged.filter(m => (m.end - m.start) >= reviewDurationMinutes);
}

export interface BestDateResult {
  date: Date;
  /** Suggested HH:MM string for the start of the event */
  time: string;
  /** true if date was shifted away from the ideal date */
  shifted: boolean;
  /** true if no nearby date had enough time — original date kept, show warning */
  hasWarning: boolean;
}

/**
 * Finds the best available day for a review near the idealDate.
 * Tries idealDate first, then alternates ±1, ±2, … up to shiftWindowDays.
 * Returns hasWarning=true if no suitable day was found.
 */
export function findBestReviewDate(
  idealDate: Date,
  routines: UserRoutine[],
  specials: SpecialFreeTime[],
  bookedEvents: CalendarEvent[],
  shiftWindowDays: number = 1,
  reviewDurationMinutes: number = 20,
  noteId?: string
): BestDateResult {

  const hasSameTopic = (dStr: string) => {
    if (!noteId) return false;
    return bookedEvents.some(e => e.date === dStr && e.note_id === noteId && e.type === 'review');
  };

  const idealStr = idealDate.toLocaleDateString('en-CA');
  const idealBlocks = getAvailableTimeBlocks(idealDate, routines, specials, bookedEvents, reviewDurationMinutes);
  
  if (idealBlocks.length > 0 && !hasSameTopic(idealStr)) {
    return { date: idealDate, time: formatTime(idealBlocks[0].start), shifted: false, hasWarning: false };
  }

  // Try shifts in order: +1, -1, +2, -2, …
  for (let delta = 1; delta <= shiftWindowDays; delta++) {
    for (const sign of [1, -1]) {
      const candidate = new Date(idealDate);
      candidate.setDate(candidate.getDate() + delta * sign);
      candidate.setHours(0, 0, 0, 0);
      
      const today = new Date(); today.setHours(0,0,0,0);
      if (candidate < today) continue;

      const candStr = candidate.toLocaleDateString('en-CA');
      if (hasSameTopic(candStr)) continue; // skip if topic is already on this day

      const candBlocks = getAvailableTimeBlocks(candidate, routines, specials, bookedEvents, reviewDurationMinutes);
      if (candBlocks.length > 0) {
        return { date: candidate, time: formatTime(candBlocks[0].start), shifted: true, hasWarning: false };
      }
    }
  }

  // No slot found within shift window
  // Try to find ANY slot regardless of same topic or not, just to give it a time
  if (idealBlocks.length > 0) {
    return { date: idealDate, time: formatTime(idealBlocks[0].start), shifted: false, hasWarning: true };
  }

  return { date: idealDate, time: '09:00', shifted: false, hasWarning: true };
}

/**
 * Re-evaluate all future spaced repetition events across all notes
 * using the current SchedulerSettings and Time Manager blocks.
 */
export async function recalculateAllFutureEvents(): Promise<void> {
  const settings = await db.schedulerSettings.get();
  const allNotes = await db.notes.getAll();
  const activeSpacedNotes = allNotes.filter(n => !n.is_deleted && n.scheduling_type === 'spaced');
  
  if (activeSpacedNotes.length === 0) return;

  const [routines, specials, allEvents] = await Promise.all([
    db.routines.getAll(),
    db.specialFreeTimes.getAll(),
    db.events.getAll()
  ]);
  
  let bookedEvents = [...allEvents];
  const todayStr = new Date().toLocaleDateString('en-CA');
  
  for (const note of activeSpacedNotes) {
    const futureEvents = bookedEvents.filter(e => e.note_id === note.id && e.type === 'review' && !e.completed && e.date > todayStr);
    for (const ev of futureEvents) {
      await db.events.delete(ev.id);
    }
    
    const futureIds = new Set(futureEvents.map(e => e.id));
    bookedEvents = bookedEvents.filter(e => !futureIds.has(e.id));
    
    const startDate = new Date(note.created_at);
    let newMilestones: Date[] = [];
    
    if ((note as any).planning_mode === 'backward' && (note as any).deadline_date) {
      newMilestones = getBackwardMilestones(note.difficulty as any, new Date((note as any).deadline_date), startDate, settings.targetRetention);
    } else {
      newMilestones = getPreviewMilestones(note.difficulty as any, startDate, settings.targetRetention);
    }
    
    for (let i = 0; i < newMilestones.length; i++) {
      let mDate = newMilestones[i];
      if (mDate.toLocaleDateString('en-CA') <= todayStr) continue;
      
      const best = findBestReviewDate(mDate, routines, specials, bookedEvents, settings.shiftWindowDays, settings.reviewDurationMinutes, note.id);
      mDate = best.date;
      
      const newEvent: CalendarEvent = {
        id: `event-note-${note.id}-recalc-${i}-${Date.now()}`,
        title: `${note.title} Review ${i + 1}`,
        type: 'review',
        date: mDate.toLocaleDateString('en-CA'),
        time: best.time,
        tags: note.tags,
        description: `Spaced repetition review ${i + 1} for: ${note.title}`,
        note_id: note.id,
        created_at: new Date().toISOString(),
        completed: false,
        time_warning: best.hasWarning,
        time_shifted: best.shifted
      };
      
      await db.events.save(newEvent);
      bookedEvents.push(newEvent);
    }
  }
}
