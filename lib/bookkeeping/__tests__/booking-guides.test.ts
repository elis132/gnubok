import { describe, it, expect } from 'vitest'
import { BOOKING_GUIDES, searchGuides } from '@/lib/bookkeeping/booking-guides'

describe('BOOKING_GUIDES catalog', () => {
  it('contains a substantial catalog', () => {
    expect(BOOKING_GUIDES.length).toBeGreaterThanOrEqual(130)
  })

  it('has unique ids', () => {
    const ids = BOOKING_GUIDES.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('uses 4-digit string account numbers on every row', () => {
    for (const guide of BOOKING_GUIDES) {
      for (const row of guide.rows) {
        expect(row.account).toMatch(/^\d{4}$/)
        expect(['D', 'K']).toContain(row.side)
        expect(row.amount.length).toBeGreaterThan(0)
      }
    }
  })

  it('has title, explanation, and keywords on every guide', () => {
    for (const guide of BOOKING_GUIDES) {
      expect(guide.title.length).toBeGreaterThan(0)
      expect(guide.explanation.length).toBeGreaterThan(20)
      expect(guide.keywords.length).toBeGreaterThan(0)
    }
  })

  it('does not reference Fortnox-specific tooling', () => {
    const text = JSON.stringify(
      BOOKING_GUIDES.map(({ sources: _sources, ...rest }) => rest)
    )
    expect(text).not.toMatch(/fortnox_/i)
    expect(text).not.toMatch(/Fortnox/)
  })
})

describe('searchGuides', () => {
  it('finds payroll guide for "lön"', () => {
    const results = searchGuides('lön arbetsgivaravgift')
    expect(results.length).toBeGreaterThan(0)
    expect(results.map((g) => g.id)).toContain('lonekorning')
  })

  it('finds guides by English keywords', () => {
    const results = searchGuides('payroll')
    expect(results.map((g) => g.id)).toContain('lonekorning')
  })

  it('matches on account numbers in keywords', () => {
    const results = searchGuides('skattekonto 1630')
    expect(results.map((g) => g.id)).toContain('skattekonto')
  })

  it('respects the limit parameter', () => {
    expect(searchGuides('moms', 2)).toHaveLength(2)
  })

  it('returns empty for empty or single-char queries', () => {
    expect(searchGuides('')).toEqual([])
    expect(searchGuides('a')).toEqual([])
  })

  it('returns empty when nothing matches', () => {
    expect(searchGuides('zzzzqqqq')).toEqual([])
  })
})
