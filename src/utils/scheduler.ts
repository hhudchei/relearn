/**
 * Spaced Repetition Scheduling Algorithm (Modified SuperMemo SM-2)
 * 
 * EDIT THIS FILE TO CHANGE THE REVIEW SCHEDULING FORMULAS AND INTERVALS.
 * All default constants, multipliers, and calculations are kept here.
 */

// ==========================================
// 1. SCHEDULER CONFIGURATION CONSTANTS
// ==========================================

export const SCHEDULER_CONFIG = {
  // Starting values for a brand new note
  DEFAULT_EASE_FACTOR: 2.5,
  MIN_EASE_FACTOR: 1.3,

  // Default review intervals (in days) for first reviews
  INTERVAL_FIRST_REVIEW: 1,  // Day 1
  INTERVAL_SECOND_REVIEW: 3, // Day 3 (Medium difficulty default)

  // Multipliers/modifications based on user-selected review difficulty
  DIFFICULTY_MODIFIERS: {
    easy: {
      easeAdjustment: 0.15, // Increase ease factor (intervals grow faster)
      intervalMultiplier: 1.5, // Extra speed multiplier for easy cards
    },
    medium: {
      easeAdjustment: 0.0, // Maintain ease factor
      intervalMultiplier: 1.0, // Standard progression
    },
    hard: {
      easeAdjustment: -0.2, // Decrease ease factor (intervals grow slower, review more often)
      intervalMultiplier: 0.6, // Slow down interval growth
    }
  }
};

// ==========================================
// 2. DYNAMIC SCHEDULING FORMULA
// ==========================================

export interface SchedulingState {
  repetitions: number;      // Number of consecutive successful reviews
  easeFactor: number;       // Ease factor (determines interval growth rate)
  previousInterval: number; // Previous interval in days
}

export interface SchedulingResult {
  repetitions: number;
  easeFactor: number;
  nextInterval: number;     // Days until next review
  nextReviewDate: Date;     // Timestamp for next review
}

/**
 * Calculates the next review date and repetition state.
 * 
 * If you want to change the review intervals formula, edit this function.
 */
export function calculateNextReview(
  difficulty: 'easy' | 'medium' | 'hard',
  currentState: SchedulingState = { repetitions: 0, easeFactor: SCHEDULER_CONFIG.DEFAULT_EASE_FACTOR, previousInterval: 0 }
): SchedulingResult {
  let { repetitions, easeFactor, previousInterval } = currentState;
  const config = SCHEDULER_CONFIG;
  const modifiers = config.DIFFICULTY_MODIFIERS[difficulty];

  // 1. Update Ease Factor based on difficulty
  easeFactor = easeFactor + modifiers.easeAdjustment;
  
  // Enforce floor limit for ease factor to prevent getting stuck in infinite review loop
  if (easeFactor < config.MIN_EASE_FACTOR) {
    easeFactor = config.MIN_EASE_FACTOR;
  }

  // 2. Calculate next review interval in days
  let nextInterval = 1;

  if (repetitions === 0) {
    // First time reviewing
    nextInterval = config.INTERVAL_FIRST_REVIEW;
    repetitions = 1;
  } else if (repetitions === 1) {
    // Second review
    nextInterval = config.INTERVAL_SECOND_REVIEW;
    repetitions = 2;
  } else {
    // Subsequent reviews: grow exponentially based on easeFactor and previous interval
    nextInterval = Math.round(previousInterval * easeFactor);
    repetitions += 1;
  }

  // Apply the difficulty-based speed multiplier
  nextInterval = Math.round(nextInterval * modifiers.intervalMultiplier);

  // Enforce a minimum interval of 1 day
  if (nextInterval < 1) {
    nextInterval = 1;
  }

  // 3. Compute next review date
  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + nextInterval);
  // Set to start of day (midnight) for consistent daily checks
  nextReviewDate.setHours(0, 0, 0, 0);

  return {
    repetitions,
    easeFactor,
    nextInterval,
    nextReviewDate
  };
}

/**
 * Helper to generate a list of review milestones for preview calendar display.
 * Generates dates for the next 5 reviews based on selected difficulty.
 */
export function getPreviewMilestones(difficulty: 'easy' | 'medium' | 'hard', startDate: Date = new Date()): Date[] {
  const milestones: Date[] = [];
  let state: SchedulingState = {
    repetitions: 0,
    easeFactor: SCHEDULER_CONFIG.DEFAULT_EASE_FACTOR,
    previousInterval: 0
  };

  let currentDate = new Date(startDate);

  for (let i = 0; i < 5; i++) {
    const result = calculateNextReview(difficulty, state);
    
    // Simulate next step state
    state = {
      repetitions: result.repetitions,
      easeFactor: result.easeFactor,
      previousInterval: result.nextInterval
    };

    // Calculate simulated date
    const milestoneDate = new Date(currentDate);
    milestoneDate.setDate(milestoneDate.getDate() + result.nextInterval);
    milestoneDate.setHours(0, 0, 0, 0);
    milestones.push(milestoneDate);
    
    // Advance start point for next simulation
    currentDate = milestoneDate;
  }

  return milestones;
}

/**
 * Calculates backward planning milestones based on a deadline date.
 * Backtracks reviews from the deadline to the start date.
 */
export function getBackwardMilestones(
  difficulty: 'easy' | 'medium' | 'hard',
  deadlineDate: Date,
  startDate: Date = new Date()
): Date[] {
  startDate.setHours(0, 0, 0, 0);
  deadlineDate.setHours(0, 0, 0, 0);
  
  const oneDay = 24 * 60 * 60 * 1000;
  const T = Math.round((deadlineDate.getTime() - startDate.getTime()) / oneDay);
  
  // If deadline is in the past or today, we cannot plan backward, fallback to forward from today
  if (T <= 1) {
    return getPreviewMilestones(difficulty, startDate);
  }

  // Get standard forward milestones
  const forwardMilestones = getPreviewMilestones(difficulty, startDate);
  const u: number[] = forwardMilestones.map(m => {
    return Math.round((m.getTime() - startDate.getTime()) / oneDay);
  });
  const uMax = u[4]; // Maximum forward offset (e.g. 82)

  const scaledMilestones: Date[] = [];
  let prevOffset = 0;
  
  for (let i = 0; i < 5; i++) {
    let offset = Math.round((u[i] * (T - 1)) / uMax);
    if (offset <= prevOffset) {
      offset = prevOffset + 1;
    }
    if (offset > T) {
      offset = T;
    }
    prevOffset = offset;

    const d = new Date(startDate);
    d.setDate(d.getDate() + offset);
    d.setHours(0, 0, 0, 0);
    scaledMilestones.push(d);
  }

  return scaledMilestones;
}
