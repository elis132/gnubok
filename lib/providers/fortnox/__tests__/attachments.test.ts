import { describe, it, expect, vi } from 'vitest'
import type { FortnoxClient } from '../client'
import {
  fetchFortnoxVoucherFileConnections,
  fetchFortnoxFinancialYears,
  downloadFortnoxArchiveFile,
} from '../attachments'

function stubClient(overrides: Partial<Record<'get' | 'getPaginated' | 'getFile', unknown>> = {}) {
  return {
    get: vi.fn(),
    getPaginated: vi.fn(),
    getFile: vi.fn(),
    ...overrides,
  } as unknown as FortnoxClient
}

describe('fetchFortnoxVoucherFileConnections', () => {
  it('maps raw rows to typed connections', async () => {
    const client = stubClient()
    vi.mocked(client.getPaginated).mockResolvedValue([
      {
        FileId: 'f9cbd94e-1f2a-4b3c-8d4e-000000000001',
        VoucherSeries: 'A',
        VoucherNumber: 42,
        VoucherYear: 3,
        VoucherDescription: 'Kvitto taxi',
      },
    ])

    const result = await fetchFortnoxVoucherFileConnections(client, 'token')
    expect(client.getPaginated).toHaveBeenCalledWith(
      'token',
      '/voucherfileconnections',
      'VoucherFileConnections',
      { pageSize: 500 },
    )
    expect(result).toEqual([
      {
        fileId: 'f9cbd94e-1f2a-4b3c-8d4e-000000000001',
        voucherSeries: 'A',
        voucherNumber: 42,
        voucherYearId: 3,
        voucherDescription: 'Kvitto taxi',
      },
    ])
  })

  it('coerces string numbers and defaults missing description to null', async () => {
    const client = stubClient()
    vi.mocked(client.getPaginated).mockResolvedValue([
      { FileId: 'guid', VoucherSeries: 'B', VoucherNumber: '7', VoucherYear: '2' },
    ])

    const result = await fetchFortnoxVoucherFileConnections(client, 'token')
    expect(result).toEqual([
      { fileId: 'guid', voucherSeries: 'B', voucherNumber: 7, voucherYearId: 2, voucherDescription: null },
    ])
  })

  it('drops rows with missing or malformed key fields', async () => {
    const client = stubClient()
    vi.mocked(client.getPaginated).mockResolvedValue([
      { FileId: 'ok', VoucherSeries: 'A', VoucherNumber: 1, VoucherYear: 1 },
      { VoucherSeries: 'A', VoucherNumber: 2, VoucherYear: 1 }, // no FileId
      { FileId: 'x', VoucherNumber: 3, VoucherYear: 1 }, // no series
      { FileId: 'y', VoucherSeries: 'A', VoucherNumber: 'abc', VoucherYear: 1 }, // NaN number
      { FileId: 'z', VoucherSeries: 'A', VoucherNumber: 4 }, // no year
    ])

    const result = await fetchFortnoxVoucherFileConnections(client, 'token')
    expect(result).toHaveLength(1)
    expect(result[0].fileId).toBe('ok')
  })
})

describe('fetchFortnoxFinancialYears', () => {
  it('builds an id → date-range index', async () => {
    const client = stubClient()
    vi.mocked(client.get).mockResolvedValue({
      FinancialYears: [
        { Id: 1, FromDate: '2024-01-01', ToDate: '2024-12-31' },
        { Id: 2, FromDate: '2025-01-01', ToDate: '2025-12-31' },
      ],
    })

    const index = await fetchFortnoxFinancialYears(client, 'token')
    expect(client.get).toHaveBeenCalledWith('token', '/financialyears')
    expect(index.get(1)).toEqual({ id: 1, fromDate: '2024-01-01', toDate: '2024-12-31' })
    expect(index.get(2)).toEqual({ id: 2, fromDate: '2025-01-01', toDate: '2025-12-31' })
  })

  it('skips malformed rows and handles a missing list', async () => {
    const client = stubClient()
    vi.mocked(client.get).mockResolvedValue({
      FinancialYears: [{ Id: 1, FromDate: '2024-01-01' }, { FromDate: '2025-01-01', ToDate: '2025-12-31' }],
    })
    expect((await fetchFortnoxFinancialYears(client, 'token')).size).toBe(0)

    vi.mocked(client.get).mockResolvedValue({})
    expect((await fetchFortnoxFinancialYears(client, 'token')).size).toBe(0)
  })
})

describe('downloadFortnoxArchiveFile', () => {
  it('downloads by file id with URL-encoding', async () => {
    const client = stubClient()
    const payload = { bytes: new ArrayBuffer(4), contentType: 'application/pdf', fileName: 'kvitto.pdf' }
    vi.mocked(client.getFile).mockResolvedValue(payload)

    const result = await downloadFortnoxArchiveFile(client, 'token', 'guid with space')
    expect(client.getFile).toHaveBeenCalledWith('token', '/archive/guid%20with%20space')
    expect(result).toBe(payload)
  })
})
