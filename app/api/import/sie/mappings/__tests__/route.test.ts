import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMockRequest, parseJsonResponse } from '@/tests/helpers'

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

vi.mock('@/lib/import/sie-import', () => ({
  saveMappings: vi.fn(),
}))

vi.mock('@/lib/company/context', () => ({
  requireCompanyId: vi.fn().mockResolvedValue('company-1'),
}))

vi.mock('@/lib/auth/require-write', () => ({
  requireWritePermission: vi.fn().mockResolvedValue({ ok: true }),
}))

import { createClient } from '@/lib/supabase/server'
import { saveMappings } from '@/lib/import/sie-import'
import { requireCompanyId } from '@/lib/company/context'
import { requireWritePermission } from '@/lib/auth/require-write'
import { POST } from '../route'

const mockCreateClient = vi.mocked(createClient)
const mockSaveMappings = vi.mocked(saveMappings)

function mockAuth(userId: string | null) {
  mockCreateClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
      }),
    },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(requireCompanyId).mockResolvedValue('company-1')
  vi.mocked(requireWritePermission).mockResolvedValue({ ok: true } as never)
})

describe('POST /api/import/sie/mappings', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth(null)
    const req = createMockRequest('/api/import/sie/mappings', {
      method: 'POST',
      body: { mappings: [] },
    })
    const { status } = await parseJsonResponse(await POST(req))
    expect(status).toBe(401)
  })

  it('returns 400 for invalid mappings payload', async () => {
    mockAuth('user-1')
    const req = createMockRequest('/api/import/sie/mappings', {
      method: 'POST',
      body: { mappings: 'not-an-array' },
    })
    const { status } = await parseJsonResponse(await POST(req))
    expect(status).toBe(400)
    expect(mockSaveMappings).not.toHaveBeenCalled()
  })

  it('saves mappings scoped to the active company, not the user id', async () => {
    mockAuth('user-1')
    const mappings = [
      {
        sourceAccount: '1910',
        sourceName: 'Kassa',
        targetAccount: '1930',
        targetName: 'Företagskonto',
        confidence: 1,
        matchType: 'manual',
      },
    ]
    const req = createMockRequest('/api/import/sie/mappings', {
      method: 'POST',
      body: { mappings },
    })
    const { status, body } = await parseJsonResponse<{ success: boolean }>(await POST(req))
    expect(status).toBe(200)
    expect(body.success).toBe(true)
    expect(mockSaveMappings).toHaveBeenCalledTimes(1)
    // Regression: mappings were previously saved under user.id, which made
    // them unreadable by GET/PUT/DELETE (all filter on company_id).
    expect(mockSaveMappings).toHaveBeenCalledWith(expect.anything(), 'company-1', mappings)
  })

  it('returns 500 when saveMappings throws', async () => {
    mockAuth('user-1')
    mockSaveMappings.mockRejectedValueOnce(new Error('db down'))
    const req = createMockRequest('/api/import/sie/mappings', {
      method: 'POST',
      body: { mappings: [{ sourceAccount: '1910', targetAccount: '1930' }] },
    })
    const { status } = await parseJsonResponse(await POST(req))
    expect(status).toBe(500)
  })
})
