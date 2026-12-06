import { describe, expect, it } from 'vitest'
import { catMood } from './mood'

// Amounts in kopecks.
const base = { incomeLate: false, shortfall: 0, belowFoodMinimum: false, safeToday: 97000, leftToday: 72000 }

describe('catMood', () => {
  it('is comfy on a normal day', () => {
    expect(catMood(base, 40000)).toEqual({ mood: 'comfy', reason: 'fine' })
  })

  it('is comfy with no food minimum set', () => {
    expect(catMood({ ...base, safeToday: 100 }, 0)).toEqual({ mood: 'comfy', reason: 'fine' })
  })

  it('is careful after going over today', () => {
    expect(catMood({ ...base, leftToday: -500 }, 40000)).toEqual({ mood: 'careful', reason: 'over' })
  })

  it('is careful when today is close to the food minimum', () => {
    expect(catMood({ ...base, safeToday: 50000 }, 40000)).toEqual({ mood: 'careful', reason: 'tight' })
    expect(catMood({ ...base, safeToday: 60000 }, 40000).mood).toBe('comfy')
  })

  it('is worried when today is below the food minimum', () => {
    expect(catMood({ ...base, safeToday: 30000, belowFoodMinimum: true }, 40000)).toEqual({ mood: 'worried', reason: 'food' })
  })

  it('is worried when there is nothing safe to spend', () => {
    expect(catMood({ ...base, safeToday: 0, leftToday: 0 }, 0)).toEqual({ mood: 'worried', reason: 'empty' })
  })

  it('is worried when bills and savings do not fit', () => {
    expect(catMood({ ...base, shortfall: 1000, safeToday: 0 }, 0)).toEqual({ mood: 'worried', reason: 'short' })
  })

  it('puts late income first', () => {
    expect(catMood({ ...base, incomeLate: true, shortfall: 1000, leftToday: -10 }, 40000)).toEqual({ mood: 'worried', reason: 'late' })
  })
})
