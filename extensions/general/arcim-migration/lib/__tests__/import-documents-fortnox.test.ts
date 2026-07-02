import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/providers/resolve-consent', () => ({
  resolveConsent: vi.fn(),
}))

vi.mock('@/lib/providers/fortnox/client', () => ({
  FortnoxClient: class {},
}))

vi.mock('@/lib/providers/bokio/client', () => ({
  BokioClient: class {},
}))

vi.mock('@/lib/providers/fortnox/attachments', () => ({
  fetchFortnoxVoucherFileConnections: vi.fn(),
  fetchFortnoxFinancialYears: vi.fn(),
  downloadFortnoxArchiveFile: vi.fn(),
}))

vi.mock('@/lib/providers/bokio/attachments', () => ({
  fetchBokioUploads: vi.fn(),
  fetchBokioVoucherIndex: vi.fn(),
  downloadBokioUpload: vi.fn(),
}))

vi.mock('@/lib/core/documents/document-service', () => ({
  uploadDocument: vi.fn(),
  computeSHA256: vi.fn(),
  ALLOWED_DOCUMENT_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
}))

vi.mock('@/lib/supabase/fetch-all', () => ({
  fetchAllRows: vi.fn(),
}))

import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveConsent } from '@/lib/providers/resolve-consent'
import {
  fetchFortnoxVoucherFileConnections,
  fetchFortnoxFinancialYears,
  downloadFortnoxArchiveFile,
} from '@/lib/providers/fortnox/attachments'
import { uploadDocument, computeSHA256 } from '@/lib/core/documents/document-service'
import { fetchAllRows } from '@/lib/supabase/fetch-all'
import { importProviderDocuments } from '../import-documents'

const mockResolveConsent = vi.mocked(resolveConsent)
const mockConnections = vi.mocked(fetchFortnoxVoucherFileConnections)
const mockFinancialYears = vi.mocked(fetchFortnoxFinancialYears)
const mockDownload = vi.mocked(downloadFortnoxArchiveFile)
const mockUploadDocument = vi.mocked(uploadDocument)
const mockComputeSHA256 = vi.mocked(computeSHA256)
const mockFetchAllRows = vi.mocked(fetchAllRows)

const supabase = {} as SupabaseClient

const PERIODS = [
  { id: 'fp-2024', period_start: '2024-01-01', period_end: '2024-12-31' },
  { id: 'fp-2025', period_start: '2025-01-01', period_end: '2025-12-31' },
]

const VOUCHERS = [
  { id: 'je-1', fiscal_period_id: 'fp-2024', source_voucher_series: 'A', source_voucher_number: 42 },
  { id: 'je-2', fiscal_period_id: 'fp-2025', source_voucher_series: 'A', source_voucher_number: 42 },
]

/** fetchAllRows is called in a fixed order: fiscal periods, vouchers, hashes. */
function queueDbRows(opts?: { hashes?: string[] }) {
  mockFetchAllRows
    .mockResolvedValueOnce(PERIODS as never)
    .mockResolvedValueOnce(VOUCHERS as never)
    .mockResolvedValueOnce((opts?.hashes ?? []).map((h) => ({ sha256_hash: h })) as never)
}

function fortnoxConsent() {
  mockResolveConsent.mockResolvedValue({
    consent: { provider: 'fortnox' },
    accessToken: 'token',
  } as never)
}

const FY_INDEX = new Map([
  [1, { id: 1, fromDate: '2024-01-01', toDate: '2024-12-31' }],
  [2, { id: 2, fromDate: '2025-01-01', toDate: '2025-12-31' }],
])

const baseOptions = {
  supabase,
  companyId: 'company-1',
  userId: 'user-1',
  consentId: 'consent-1',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('importProviderDocuments — fortnox', () => {
  it('downloads a connected file and links it to the right verifikat per fiscal year', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 2, voucherDescription: 'Kvitto' },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)
    mockDownload.mockResolvedValue({
      bytes: new ArrayBuffer(8),
      contentType: 'application/pdf',
      fileName: 'kvitto.pdf',
    })
    mockComputeSHA256.mockResolvedValue('hash-1')

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ provider: 'fortnox', scanned: 1, linked: 1, unmatched: 0, failed: 0 })
    // Year id 2 → 2025 → the fp-2025 voucher A42 (je-2), NOT the 2024 one.
    expect(mockUploadDocument).toHaveBeenCalledWith(
      supabase,
      'user-1',
      'company-1',
      expect.objectContaining({ name: 'kvitto.pdf', type: 'application/pdf' }),
      { upload_source: 'api', journal_entry_id: 'je-2' },
    )
  })

  it('synthesises a filename when the archive response has none', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 1, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)
    mockDownload.mockResolvedValue({ bytes: new ArrayBuffer(8), contentType: 'image/png', fileName: null })
    mockComputeSHA256.mockResolvedValue('hash-1')

    await importProviderDocuments(baseOptions)

    expect(mockUploadDocument).toHaveBeenCalledWith(
      supabase,
      'user-1',
      'company-1',
      expect.objectContaining({ name: 'A42.png' }),
      expect.objectContaining({ journal_entry_id: 'je-1' }),
    )
  })

  it('counts a connection with an unknown financial-year id as unmatched', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 99, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ scanned: 1, linked: 0, unmatched: 1 })
    expect(result.unmatchedSamples[0]).toMatchObject({ uploadId: 'file-1', voucher: '(unresolved)' })
    expect(mockDownload).not.toHaveBeenCalled()
  })

  it('counts a voucher with no matching verifikat as unmatched', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'B', voucherNumber: 7, voucherYearId: 1, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ scanned: 1, linked: 0, unmatched: 1 })
    expect(result.unmatchedSamples[0]).toMatchObject({ voucher: 'B7', date: '2024-01-01' })
  })

  it('skips content already archived for the company (idempotent re-run)', async () => {
    fortnoxConsent()
    queueDbRows({ hashes: ['already-there'] })
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 1, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)
    mockDownload.mockResolvedValue({ bytes: new ArrayBuffer(8), contentType: 'application/pdf', fileName: null })
    mockComputeSHA256.mockResolvedValue('already-there')

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ scanned: 1, linked: 0, skipped: 1 })
    expect(mockUploadDocument).not.toHaveBeenCalled()
  })

  it('dry run resolves targets without downloading or writing', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 1, voucherDescription: null },
      { fileId: 'file-2', voucherSeries: 'B', voucherNumber: 9, voucherYearId: 1, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)

    const result = await importProviderDocuments({ ...baseOptions, dryRun: true })

    expect(result).toMatchObject({ dryRun: true, scanned: 2, linked: 1, unmatched: 1 })
    expect(mockDownload).not.toHaveBeenCalled()
    expect(mockUploadDocument).not.toHaveBeenCalled()
  })

  it('counts a failed download without aborting the sweep', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 1, voucherDescription: null },
      { fileId: 'file-2', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 2, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)
    mockDownload
      .mockRejectedValueOnce(new Error('429 rate limited'))
      .mockResolvedValueOnce({ bytes: new ArrayBuffer(8), contentType: 'application/pdf', fileName: null })
    mockComputeSHA256.mockResolvedValue('hash-2')

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ scanned: 2, linked: 1, failed: 1 })
    expect(mockUploadDocument).toHaveBeenCalledTimes(1)
  })

  it('stores without a declared type when the content type is not allowed', async () => {
    fortnoxConsent()
    queueDbRows()
    mockConnections.mockResolvedValue([
      { fileId: 'file-1', voucherSeries: 'A', voucherNumber: 42, voucherYearId: 1, voucherDescription: null },
    ])
    mockFinancialYears.mockResolvedValue(FY_INDEX)
    mockDownload.mockResolvedValue({
      bytes: new ArrayBuffer(8),
      contentType: 'application/x-unknown',
      fileName: 'blob.dat',
    })
    mockComputeSHA256.mockResolvedValue('hash-1')

    await importProviderDocuments(baseOptions)

    expect(mockUploadDocument).toHaveBeenCalledWith(
      supabase,
      'user-1',
      'company-1',
      expect.objectContaining({ name: 'blob.dat', type: undefined }),
      expect.anything(),
    )
  })
})

describe('importProviderDocuments — unsupported provider', () => {
  it('is a no-op for providers without a document API', async () => {
    mockResolveConsent.mockResolvedValue({
      consent: { provider: 'visma' },
      accessToken: 'token',
    } as never)

    const result = await importProviderDocuments(baseOptions)

    expect(result).toMatchObject({ provider: 'visma', scanned: 0, linked: 0 })
    expect(mockFetchAllRows).not.toHaveBeenCalled()
  })
})
