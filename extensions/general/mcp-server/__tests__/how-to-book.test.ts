import { describe, it, expect } from 'vitest'
import { tools } from '../server'

const tool = tools.find((t) => t.name === 'gnubok_how_to_book')!

async function call(args: Record<string, unknown>) {
  return (await tool.execute(args, 'company-id', 'user-id', {} as never, {
    type: 'api_key',
  })) as {
    query: string
    matches: number
    guides: Array<{
      id: string
      title: string
      category: string
      rows: Array<{ account: string; side: 'D' | 'K'; amount: string }>
      caveats: string[]
    }>
  }
}

describe('gnubok_how_to_book', () => {
  it('is registered as a read-only tool', () => {
    expect(tool).toBeDefined()
    expect(tool.annotations.readOnlyHint).toBe(true)
  })

  it('returns matching guides with voucher rows', async () => {
    const result = await call({ query: 'lön arbetsgivaravgift' })
    expect(result.matches).toBeGreaterThan(0)
    expect(result.guides.map((g) => g.id)).toContain('lonekorning')
    const guide = result.guides.find((g) => g.id === 'lonekorning')!
    expect(guide.rows.length).toBeGreaterThan(0)
    expect(guide.rows[0].account).toMatch(/^\d{4}$/)
  })

  it('defaults to 3 results and caps limit at 10', async () => {
    const byDefault = await call({ query: 'moms' })
    expect(byDefault.guides.length).toBeLessThanOrEqual(3)
    const capped = await call({ query: 'moms', limit: 50 })
    expect(capped.guides.length).toBeLessThanOrEqual(10)
  })

  it('returns empty result for unmatched query', async () => {
    const result = await call({ query: 'zzzzqqqq' })
    expect(result.matches).toBe(0)
    expect(result.guides).toEqual([])
  })

  it('rejects too-short queries', async () => {
    await expect(call({ query: ' x ' })).rejects.toThrow(/at least 2 characters/)
  })
})
