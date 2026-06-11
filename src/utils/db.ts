import { createClient } from '@supabase/supabase-js';

// ==========================================
// 1. DATA MODELS DEFINITIONS
// ==========================================

export interface Tag {
  id: string;
  name: string;
  icon: string;
  color: string;
  created_at: string;
}

export interface Note {
  id: string;
  title: string;
  subtitle: string;
  content: string;
  created_at: string;
  updated_at: string;
  tags: string[]; // tag names or IDs
  difficulty: 'easy' | 'medium' | 'hard';
  repetitions: number;
  easeFactor: number;
  previousInterval: number;
  next_review_date: string; // ISO String date YYYY-MM-DD
  is_deleted: boolean;
  deleted_at: string | null;
  scheduling_type?: 'one-off' | 'spaced';
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: 'manual' | 'review';
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  tags: string[];
  description: string;
  note_id: string | null;
  created_at: string;
  completed?: boolean;
  /** True when scheduler could not find a free time slot near this date */
  time_warning?: boolean;
  /** True when scheduler shifted this review to a nearby day with free time */
  time_shifted?: boolean;
}

export interface StudyStats {
  streak: number;
  longestStreak: number;
  weeklyGoalHours: number; // in hours, e.g. 20
  sessions: { date: string; durationMinutes: number }[]; // YYYY-MM-DD
}

export interface UserRoutine {
  id: string;
  label: string; // e.g. 'Morning Review', 'Evening Study'
  dayOfWeek: 'Every Day' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday' | 'Mondays & Wednesdays' | 'Tuesdays & Thursdays' | 'Weekdays' | 'Weekends';
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  created_at: string;
}

export interface SpecialFreeTime {
  id: string;
  label: string; // e.g. 'Weekend Grind'
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  created_at: string;
}

export interface SchedulerSettings {
  /** Forgetting curve target retention 0.0–1.0, default 0.80 */
  targetRetention: number;
  /** How many days ± to shift a review when the ideal day is busy, default 1 */
  shiftWindowDays: number;
  /** Minutes budgeted per review session, default 20 */
  reviewDurationMinutes: number;
}

// ==========================================
// 2. DEFAULT INITIAL DATA
// ==========================================

const DEFAULT_TAGS: Tag[] = [
  { id: 'tag-science', name: 'Science', icon: 'science', color: 'secondary', created_at: new Date().toISOString() },
  { id: 'tag-literature', name: 'Literature', icon: 'menu_book', color: 'tertiary', created_at: new Date().toISOString() },
  { id: 'tag-math', name: 'Math', icon: 'calculate', color: 'primary', created_at: new Date().toISOString() },
  { id: 'tag-languages', name: 'Languages', icon: 'language', color: 'outline', created_at: new Date().toISOString() }
];

const DEFAULT_NOTES: Note[] = [
  {
    id: 'note-1',
    title: 'Photosynthesis Cycle',
    subtitle: 'Chapter 2: Light Reactions and Calvin Cycle',
    content: `<h2>1. Light-Dependent Reactions</h2><p>Occur in the thylakoid membranes. Solar energy is absorbed by chlorophyll and converted into chemical energy (ATP and NADPH), releasing oxygen as a byproduct.</p><h2>2. Calvin Cycle (Light-Independent)</h2><p>Occurs in the stroma. Carbon dioxide is fixed using ATP and NADPH to synthesize glyceraldehyde-3-phosphate (G3P), which forms glucose. Key enzyme involved is <strong>RuBisCO</strong>.</p>`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    tags: ['Science'],
    difficulty: 'medium',
    repetitions: 1,
    easeFactor: 2.5,
    previousInterval: 1,
    next_review_date: new Date().toLocaleDateString('en-CA'), // Due today
    is_deleted: false,
    deleted_at: null,
    scheduling_type: 'spaced'
  },
  {
    id: 'note-2',
    title: 'Character Motifs in Gatsby',
    subtitle: 'F. Scott Fitzgerald - The Great Gatsby Analysis',
    content: `<h2>1. The Green Light</h2><p>Situated at the end of Daisy's dock. Represents Gatsby's hopes and dreams for the future, and more broadly, the elusive nature of the American Dream.</p><h2>2. The Eyes of Doctor T.J. Eckleburg</h2><p>A fading billboard in the Valley of Ashes. Interpreted by George Wilson as the eyes of God watching over the moral decay of society.</p>`,
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(), // 2 days ago
    updated_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    tags: ['Literature'],
    difficulty: 'easy',
    repetitions: 2,
    easeFactor: 2.65,
    previousInterval: 3,
    next_review_date: new Date(Date.now() + 86400000).toLocaleDateString('en-CA'), // Due tomorrow
    is_deleted: false,
    deleted_at: null,
    scheduling_type: 'spaced'
  },
  {
    id: 'note-3',
    title: 'Cellular Biology Overview',
    subtitle: 'Chapter 3: Structure and Function of Eukaryotic Cells',
    content: `<h2>1. The Nucleus</h2><p>The control center of the cell. Contains the cell's genetic material (DNA), which holds instructions for protein synthesis.</p><ul><li><strong>Nuclear Envelope:</strong> A double membrane surrounding the nucleus.</li><li><strong>Nucleolus:</strong> Dense region where ribosomes are synthesized.</li></ul><h2>2. Mitochondria</h2><p>Powerhouse of the cell. Generates ATP through cellular respiration.</p>`,
    created_at: new Date(Date.now() - 86400000 * 4).toISOString(), // 4 days ago
    updated_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    tags: ['Science'],
    difficulty: 'medium',
    repetitions: 0,
    easeFactor: 2.5,
    previousInterval: 0,
    next_review_date: new Date(Date.now() - 86400000).toLocaleDateString('en-CA'), // Overdue (1 day ago)
    is_deleted: false,
    deleted_at: null,
    scheduling_type: 'spaced'
  },
  {
    id: 'note-4',
    title: 'Chemistry Lab Homework',
    subtitle: 'Acid-Base Titration Analysis',
    content: `<h2>1. Objective</h2><p>To determine the concentration of an unknown hydrochloric acid solution by titrating it with a standardized sodium hydroxide solution using phenolphthalein as an indicator.</p><h2>2. Key Reactions</h2><p>HCl + NaOH &rarr; NaCl + H2O</p><h2>3. Observations</h2><p>The endpoint is reached when the solution turns a persistent light pink color.</p>`,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    tags: ['Science'],
    difficulty: 'medium',
    repetitions: 1,
    easeFactor: 2.5,
    previousInterval: 1,
    next_review_date: new Date().toLocaleDateString('en-CA'), // Due today
    is_deleted: false,
    deleted_at: null,
    scheduling_type: 'one-off'
  }
];

const DEFAULT_EVENTS: CalendarEvent[] = [
  {
    id: 'event-1',
    title: 'Photosynthesis Cycle Review 1',
    type: 'review',
    date: new Date().toLocaleDateString('en-CA'), // Today
    time: '10:00',
    tags: ['Science'],
    description: 'Spaced repetition review 1 for: Photosynthesis Cycle',
    note_id: 'note-1',
    created_at: new Date().toISOString(),
    completed: false
  },
  {
    id: 'event-2',
    title: 'Chemistry Lab Homework Review 1',
    type: 'review',
    date: new Date().toLocaleDateString('en-CA'), // Today
    time: '14:30',
    tags: ['Science'],
    description: 'Spaced repetition review 1 for: Chemistry Lab Homework',
    note_id: 'note-4',
    created_at: new Date().toISOString(),
    completed: false
  },
  {
    id: 'event-3',
    title: 'Cellular Biology Overview Review 1',
    type: 'review',
    date: new Date(Date.now() - 86400000).toLocaleDateString('en-CA'), // Yesterday
    time: '09:00',
    tags: ['Science'],
    description: 'Spaced repetition review 1 for: Cellular Biology Overview',
    note_id: 'note-3',
    created_at: new Date().toISOString(),
    completed: false
  }
];

const DEFAULT_STATS: StudyStats = {
  streak: 5,
  longestStreak: 12,
  weeklyGoalHours: 20,
  sessions: [
    { date: new Date(Date.now() - 86400000 * 4).toISOString().split('T')[0], durationMinutes: 45 },
    { date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0], durationMinutes: 60 },
    { date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0], durationMinutes: 30 },
    { date: new Date(Date.now() - 86400000).toISOString().split('T')[0], durationMinutes: 90 },
    { date: new Date().toISOString().split('T')[0], durationMinutes: 40 }
  ]
};

const DEFAULT_SCHEDULER_SETTINGS: SchedulerSettings = {
  targetRetention: 0.80,
  shiftWindowDays: 1,
  reviewDurationMinutes: 20,
};

const DEFAULT_ROUTINES: UserRoutine[] = [
  {
    id: 'routine-1',
    label: 'Morning Review',
    dayOfWeek: 'Every Day',
    startTime: '08:00',
    endTime: '09:00',
    created_at: new Date().toISOString()
  },
  {
    id: 'routine-2',
    label: 'Evening Study',
    dayOfWeek: 'Mondays & Wednesdays',
    startTime: '18:00',
    endTime: '20:30',
    created_at: new Date().toISOString()
  }
];

const DEFAULT_SPECIAL_SLOTS: SpecialFreeTime[] = [
  {
    id: 'special-1',
    label: 'Weekend Sprint',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    startTime: '14:00',
    endTime: '17:00',
    created_at: new Date().toISOString()
  }
];

// ==========================================
// 3. SUPABASE CLIENT & MODE DETECTOR
// ==========================================

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Instantiate supabase client only if configuration is provided
export const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

// Determine if we are in guest mode or supabase mode
export function getStorageMode(): 'guest' | 'supabase' {
  if (typeof window === 'undefined') return 'guest';
  if (!supabase) return 'guest';
  
  const mode = localStorage.getItem('relearn_storage_mode');
  return mode === 'supabase' ? 'supabase' : 'guest';
}

export function setStorageMode(mode: 'guest' | 'supabase') {
  if (typeof window !== 'undefined') {
    localStorage.setItem('relearn_storage_mode', mode);
  }
}

async function withUser<T>(item: T): Promise<T & { user_id?: string }> {
  if (supabase) {
    const { data: user } = await supabase.auth.getUser();
    if (user?.user) {
      return { ...item, user_id: user.user.id };
    }
  }
  return item as T & { user_id?: string };
}

// ==========================================
// 4. LOCALSTORAGE IMPLEMENTATION (GUEST MODE)
// ==========================================

const LOCAL_KEYS = {
  NOTES: 'relearn_local_notes',
  TAGS: 'relearn_local_tags',
  EVENTS: 'relearn_local_events',
  STATS: 'relearn_local_stats',
  ROUTINES: 'relearn_local_routines',
  SPECIAL_SLOTS: 'relearn_local_special_slots',
  SCHEDULER_SETTINGS: 'relearn_local_scheduler_settings',
};

function getLocalData<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  const raw = localStorage.getItem(key);
  if (!raw) {
    localStorage.setItem(key, JSON.stringify(defaultValue));
    return defaultValue;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function setLocalData<T>(key: string, data: T) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(data));
  }
}

// ==========================================
// 5. UNIFIED DB ADAPTER
// ==========================================

export const db = {
  notes: {
    async getAll(): Promise<Note[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('notes').select('*').eq('is_deleted', false);
        if (!error && data) return data as Note[];
      }
      // Fallback
      return getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES).filter(n => !n.is_deleted);
    },

    async getDeleted(): Promise<Note[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('notes').select('*').eq('is_deleted', true);
        if (!error && data) return data as Note[];
      }
      return getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES).filter(n => n.is_deleted);
    },

    async getById(id: string): Promise<Note | null> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('notes').select('*').eq('id', id).single();
        if (!error && data) return data as Note;
      }
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      return notes.find(n => n.id === id) || null;
    },

    async save(note: Note): Promise<Note> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('notes').upsert(await withUser(note)).select().single();
        if (!error && data) return data as Note;
      }
      // Fallback
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      const idx = notes.findIndex(n => n.id === note.id);
      if (idx > -1) {
        notes[idx] = { ...note, updated_at: new Date().toISOString() };
      } else {
        notes.push({ ...note, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      }
      setLocalData(LOCAL_KEYS.NOTES, notes);
      return note;
    },

    async softDelete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('notes').update({ is_deleted: true, deleted_at: new Date().toISOString() }).eq('id', id);
        return !error;
      }
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      const idx = notes.findIndex(n => n.id === id);
      if (idx > -1) {
        notes[idx].is_deleted = true;
        notes[idx].deleted_at = new Date().toISOString();
        setLocalData(LOCAL_KEYS.NOTES, notes);
        return true;
      }
      return false;
    },

    async restore(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('notes').update({ is_deleted: false, deleted_at: null }).eq('id', id);
        return !error;
      }
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      const idx = notes.findIndex(n => n.id === id);
      if (idx > -1) {
        notes[idx].is_deleted = false;
        notes[idx].deleted_at = null;
        setLocalData(LOCAL_KEYS.NOTES, notes);
        return true;
      }
      return false;
    },

    async hardDelete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('notes').delete().eq('id', id);
        return !error;
      }
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      const filtered = notes.filter(n => n.id !== id);
      setLocalData(LOCAL_KEYS.NOTES, filtered);
      return true;
    },

    async emptyTrash(): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('notes').delete().eq('is_deleted', true);
        return !error;
      }
      const notes = getLocalData<Note[]>(LOCAL_KEYS.NOTES, DEFAULT_NOTES);
      const active = notes.filter(n => !n.is_deleted);
      setLocalData(LOCAL_KEYS.NOTES, active);
      return true;
    }
  },

  tags: {
    async getAll(): Promise<Tag[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data: user } = await supabase.auth.getUser();
        if (!user?.user) return [];
        const { data, error } = await supabase.from('tags').select('*').eq('user_id', user.user.id);
        if (!error && data && data.length > 0) return data as Tag[];
        
        // Seed defaults
        const defaultTagsForUser = DEFAULT_TAGS.map(t => {
          const { id, ...rest } = t;
          return { ...rest, user_id: user.user.id };
        });
        await supabase.from('tags').insert(defaultTagsForUser);
        const { data: newTags } = await supabase.from('tags').select('*').eq('user_id', user.user.id);
        if (newTags) return newTags as Tag[];
      }
      return getLocalData<Tag[]>(LOCAL_KEYS.TAGS, DEFAULT_TAGS);
    },

    async save(tag: Tag): Promise<Tag> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('tags').upsert(await withUser(tag)).select().single();
        if (!error && data) return data as Tag;
      }
      const tags = getLocalData<Tag[]>(LOCAL_KEYS.TAGS, DEFAULT_TAGS);
      const idx = tags.findIndex(t => t.id === tag.id);
      if (idx > -1) {
        tags[idx] = tag;
      } else {
        tags.push(tag);
      }
      setLocalData(LOCAL_KEYS.TAGS, tags);
      return tag;
    },

    async delete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('tags').delete().eq('id', id);
        return !error;
      }
      const tags = getLocalData<Tag[]>(LOCAL_KEYS.TAGS, DEFAULT_TAGS);
      const filtered = tags.filter(t => t.id !== id);
      setLocalData(LOCAL_KEYS.TAGS, filtered);
      return true;
    }
  },

  events: {
    async getAll(): Promise<CalendarEvent[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('events').select('*');
        if (!error && data) return data as CalendarEvent[];
      }
      return getLocalData<CalendarEvent[]>(LOCAL_KEYS.EVENTS, DEFAULT_EVENTS);
    },

    async save(event: CalendarEvent): Promise<CalendarEvent> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('events').upsert(await withUser(event)).select().single();
        if (!error && data) return data as CalendarEvent;
      }
      const events = getLocalData<CalendarEvent[]>(LOCAL_KEYS.EVENTS, DEFAULT_EVENTS);
      const idx = events.findIndex(e => e.id === event.id);
      if (idx > -1) {
        events[idx] = event;
      } else {
        events.push(event);
      }
      setLocalData(LOCAL_KEYS.EVENTS, events);
      return event;
    },

    async delete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('events').delete().eq('id', id);
        return !error;
      }
      const events = getLocalData<CalendarEvent[]>(LOCAL_KEYS.EVENTS, DEFAULT_EVENTS);
      const filtered = events.filter(e => e.id !== id);
      setLocalData(LOCAL_KEYS.EVENTS, filtered);
      return true;
    },

    async deleteByNoteId(noteId: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { error } = await supabase.from('events').delete().eq('note_id', noteId);
        return !error;
      }
      const events = getLocalData<CalendarEvent[]>(LOCAL_KEYS.EVENTS, DEFAULT_EVENTS);
      const filtered = events.filter(e => e.note_id !== noteId);
      setLocalData(LOCAL_KEYS.EVENTS, filtered);
      return true;
    }
  },

  stats: {
    async get(): Promise<StudyStats> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('stats').select('*').single();
        if (!error && data) return data as StudyStats;
      }
      return getLocalData<StudyStats>(LOCAL_KEYS.STATS, DEFAULT_STATS);
    },

    async save(stats: StudyStats): Promise<StudyStats> {
      if (getStorageMode() === 'supabase' && supabase) {
        const { data, error } = await supabase.from('stats').upsert(await withUser(stats)).select().single();
        if (!error && data) return data as StudyStats;
      }
      setLocalData(LOCAL_KEYS.STATS, stats);
      return stats;
    },

    async recordStudySession(minutes: number): Promise<StudyStats> {
      const stats = await this.get();
      const today = new Date().toISOString().split('T')[0];
      const sessionIdx = stats.sessions.findIndex(s => s.date === today);
      
      if (sessionIdx > -1) {
        stats.sessions[sessionIdx].durationMinutes += minutes;
      } else {
        stats.sessions.push({ date: today, durationMinutes: minutes });
        
        // Update streak logic
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const hadSessionYesterday = stats.sessions.some(s => s.date === yesterday);
        if (hadSessionYesterday) {
          stats.streak += 1;
        } else {
          stats.streak = 1;
        }
        if (stats.streak > stats.longestStreak) {
          stats.longestStreak = stats.streak;
        }
      }
      return this.save(stats);
    }
  },

  routines: {
    async getAll(): Promise<UserRoutine[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { data: user } = await supabase.auth.getUser();
          if (!user?.user) return [];
          const { data, error } = await supabase.from('routines').select('*').eq('user_id', user.user.id);
          if (!error && data && data.length > 0) return data as UserRoutine[];
          
          // Seed defaults
          const defaultRoutinesForUser = DEFAULT_ROUTINES.map(r => {
            const { id, ...rest } = r;
            return { ...rest, user_id: user.user.id };
          });
          await supabase.from('routines').insert(defaultRoutinesForUser);
          const { data: newRoutines } = await supabase.from('routines').select('*').eq('user_id', user.user.id);
          if (newRoutines && newRoutines.length > 0) return newRoutines as UserRoutine[];
        } catch (e) {
          console.warn('Supabase routines table not found, falling back to localStorage');
        }
      }
      return getLocalData<UserRoutine[]>(LOCAL_KEYS.ROUTINES, DEFAULT_ROUTINES);
    },

    async save(routine: UserRoutine): Promise<UserRoutine> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { data, error } = await supabase.from('routines').upsert(await withUser(routine)).select().single();
          if (!error && data) return data as UserRoutine;
        } catch (e) {
          console.warn('Supabase routines save failed, falling back to localStorage');
        }
      }
      const routines = getLocalData<UserRoutine[]>(LOCAL_KEYS.ROUTINES, DEFAULT_ROUTINES);
      const idx = routines.findIndex(r => r.id === routine.id);
      if (idx > -1) {
        routines[idx] = routine;
      } else {
        routines.push(routine);
      }
      setLocalData(LOCAL_KEYS.ROUTINES, routines);
      return routine;
    },

    async delete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { error } = await supabase.from('routines').delete().eq('id', id);
          if (!error) return true;
        } catch (e) {
          console.warn('Supabase routines delete failed, falling back to localStorage');
        }
      }
      const routines = getLocalData<UserRoutine[]>(LOCAL_KEYS.ROUTINES, DEFAULT_ROUTINES);
      const filtered = routines.filter(r => r.id !== id);
      setLocalData(LOCAL_KEYS.ROUTINES, filtered);
      return true;
    }
  },

  specialFreeTimes: {
    async getAll(): Promise<SpecialFreeTime[]> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { data, error } = await supabase.from('special_free_times').select('*');
          if (!error && data) return data as SpecialFreeTime[];
        } catch (e) {
          console.warn('Supabase special_free_times table not found, falling back to localStorage');
        }
      }
      return getLocalData<SpecialFreeTime[]>(LOCAL_KEYS.SPECIAL_SLOTS, DEFAULT_SPECIAL_SLOTS);
    },

    async save(slot: SpecialFreeTime): Promise<SpecialFreeTime> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { data, error } = await supabase.from('special_free_times').upsert(await withUser(slot)).select().single();
          if (!error && data) return data as SpecialFreeTime;
        } catch (e) {
          console.warn('Supabase special_free_times save failed, falling back to localStorage');
        }
      }
      const specials = getLocalData<SpecialFreeTime[]>(LOCAL_KEYS.SPECIAL_SLOTS, DEFAULT_SPECIAL_SLOTS);
      const idx = specials.findIndex(s => s.id === slot.id);
      if (idx > -1) {
        specials[idx] = slot;
      } else {
        specials.push(slot);
      }
      setLocalData(LOCAL_KEYS.SPECIAL_SLOTS, specials);
      return slot;
    },

    async delete(id: string): Promise<boolean> {
      if (getStorageMode() === 'supabase' && supabase) {
        try {
          const { error } = await supabase.from('special_free_times').delete().eq('id', id);
          if (!error) return true;
        } catch (e) {
          console.warn('Supabase special_free_times delete failed, falling back to localStorage');
        }
      }
      const specials = getLocalData<SpecialFreeTime[]>(LOCAL_KEYS.SPECIAL_SLOTS, DEFAULT_SPECIAL_SLOTS);
      const filtered = specials.filter(s => s.id !== id);
      setLocalData(LOCAL_KEYS.SPECIAL_SLOTS, filtered);
      return true;
    }
  },

  schedulerSettings: {
    async get(): Promise<SchedulerSettings> {
      return getLocalData<SchedulerSettings>(LOCAL_KEYS.SCHEDULER_SETTINGS, DEFAULT_SCHEDULER_SETTINGS);
    },
    async save(settings: SchedulerSettings): Promise<SchedulerSettings> {
      setLocalData(LOCAL_KEYS.SCHEDULER_SETTINGS, settings);
      return settings;
    },
  }
};

// Self-healing migration for default seed data consistency
if (typeof window !== 'undefined') {
  try {
    const rawNotes = localStorage.getItem(LOCAL_KEYS.NOTES);
    let migratedNotes: Note[] = [];
    let notesChanged = false;

    if (rawNotes) {
      const notes = JSON.parse(rawNotes) as Note[];
      
      // Inject note-4 if missing
      if (!notes.some(n => n.id === 'note-4')) {
        const chemistryNote = DEFAULT_NOTES.find(n => n.id === 'note-4');
        if (chemistryNote) {
          notes.push(chemistryNote);
          notesChanged = true;
        }
      }

      // Check and add scheduling_type if missing
      notes.forEach(note => {
        if (!note.scheduling_type) {
          note.scheduling_type = note.id === 'note-4' ? 'one-off' : 'spaced';
          notesChanged = true;
        }
      });

      migratedNotes = notes;
      if (notesChanged) {
        localStorage.setItem(LOCAL_KEYS.NOTES, JSON.stringify(notes));
      }
    }

    const rawEvents = localStorage.getItem(LOCAL_KEYS.EVENTS);
    if (rawEvents) {
      const events = JSON.parse(rawEvents) as CalendarEvent[];
      let eventsChanged = false;

      // Add event-3 if missing
      if (!events.some(e => e.id === 'event-3')) {
        const cbEvent = DEFAULT_EVENTS.find(e => e.id === 'event-3');
        if (cbEvent) {
          events.push(cbEvent);
          eventsChanged = true;
        }
      }

      // Update event-2 if note_id is null or type is manual
      const ev2Idx = events.findIndex(e => e.id === 'event-2');
      if (ev2Idx > -1 && (!events[ev2Idx].note_id || events[ev2Idx].type === 'manual')) {
        const seedEv2 = DEFAULT_EVENTS.find(e => e.id === 'event-2');
        if (seedEv2) {
          events[ev2Idx] = { ...seedEv2, completed: events[ev2Idx].completed ?? false };
          eventsChanged = true;
        }
      }

      // Check and initialize completed property for all events
      events.forEach(event => {
        if (event.completed === undefined) {
          event.completed = false;
          eventsChanged = true;
        }
      });

      if (eventsChanged) {
        localStorage.setItem(LOCAL_KEYS.EVENTS, JSON.stringify(events));
      }
    }
  } catch (e) {
    console.error('Error migrating local seed data:', e);
  }
}
