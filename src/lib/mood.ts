import type { BudgetResult } from './budget'

/** How the cat buddy feels about the money. Never cruel: worried at most. */
export type Mood = 'comfy' | 'careful' | 'worried'

/** Why it feels that way; the Today screen turns this into what the cat says. */
export type MoodReason = 'late' | 'short' | 'food' | 'empty' | 'over' | 'tight' | 'fine'

export interface CatMood {
  mood: Mood
  reason: MoodReason
}

/** Below this many food-days of money a day, the cat gets careful. */
export const TIGHT_FOOD_DAYS = 1.5

type MoodInput = Pick<BudgetResult, 'incomeLate' | 'shortfall' | 'belowFoodMinimum' | 'safeToday' | 'leftToday'>

/**
 * Pick the cat's mood from today's numbers. Most serious first:
 * worried when income is late, bills don't fit, today is below the food money
 * or there is nothing safe to spend; careful when today went over or money is
 * close to the food minimum; comfy otherwise.
 */
export function catMood(b: MoodInput, foodMinimum: number): CatMood {
  if (b.incomeLate) return { mood: 'worried', reason: 'late' }
  if (b.shortfall > 0) return { mood: 'worried', reason: 'short' }
  if (b.belowFoodMinimum) return { mood: 'worried', reason: 'food' }
  if (b.safeToday <= 0) return { mood: 'worried', reason: 'empty' }
  if (b.leftToday < 0) return { mood: 'careful', reason: 'over' }
  if (foodMinimum > 0 && b.safeToday < foodMinimum * TIGHT_FOOD_DAYS) return { mood: 'careful', reason: 'tight' }
  return { mood: 'comfy', reason: 'fine' }
}
