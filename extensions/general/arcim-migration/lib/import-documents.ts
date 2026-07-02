/**
 * Provider document (underlag) import — best-effort, re-runnable.
 *
 * The migration imports the GL via SIE and the entity registers via the
 * provider API, but the receipts/underlag attached to each verifikat are not
 * carried by either. This step closes that gap for Bokio and Fortnox: it
 * lists the provider's voucher-linked files, resolves each receipt's target
 * gnubok verifikat from the SIE-preserved source voucher number, and stores
 * it through the document service (storage + document_attachments), linked
 * to the journal entry.
 *
 *  - Bokio: pages `/uploads` (each carries a journalEntryId) and resolves the
 *    voucher number via the journal-entries index.
 *  - Fortnox: pages `/voucherfileconnections` (each carries series + number +
 *    financial-year id) and resolves the fiscal year via `/financialyears`.
 *
 * Guarantees:
 *  - Idempotent: a receipt already archived for this company (same content,
 *    keyed on company_id + sha256) is skipped, so re-runs don't duplicate.
 *    This matters because a receipt linked to a posted verifikat becomes
 *    räkenskapsinformation and is undeletable (BFL 7 kap 2§ / WORM triggers).
 *  - Best-effort: a per-receipt failure is counted and logged, never thrown,
 *    so one bad download can't abort the sweep.
 *
 * Driven from its own /import-documents route rather than the migration's
 * critical path: the provider document APIs are rate-limited (Bokio
 * 200 req/60s; Fortnox 300 req/60s) and a full sweep can issue hundreds of
 * download calls.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveConsent } from '@/lib/providers/resolve-consent'
import { BokioClient } from '@/lib/providers/bokio/client'
import { FortnoxClient } from '@/lib/providers/fortnox/client'
import {
  fetchBokioUploads,
  fetchBokioVoucherIndex,
  downloadBokioUpload,
} from '@/lib/providers/bokio/attachments'
import {
  fetchFortnoxVoucherFileConnections,
  fetchFortnoxFinancialYears,
  downloadFortnoxArchiveFile,
} from '@/lib/providers/fortnox/attachments'
import {
  uploadDocument,
  computeSHA256,
  ALLOWED_DOCUMENT_TYPES,
} from '@/lib/core/documents/document-service'
import { fetchAllRows } from '@/lib/supabase/fetch-all'
import { createLogger } from '@/lib/logger'

const log = createLogger('extensions/arcim-migration/import-documents')

/** Providers this step can fetch underlag from. */
export const DOCUMENT_IMPORT_PROVIDERS = ['bokio', 'fortnox'] as const

export interface ImportDocumentsOptions {
  supabase: SupabaseClient
  companyId: string
  userId: string
  consentId: string
  /** Resolve + report what would be attached without downloading or writing. */
  dryRun?: boolean
}

export interface ImportDocumentsResult {
  provider: string
  /** Provider files linked to a voucher that were considered. */
  scanned: number
  /** Receipts newly archived and linked to their verifikat. */
  linked: number
  /** Receipts already archived for this company (sha256 match) — re-run skip. */
  skipped: number
  /** Files whose provider voucher reference resolved to no gnubok verifikat. */
  unmatched: number
  /** Receipts that failed to download/validate/store (counted, not thrown). */
  failed: number
  dryRun: boolean
  /** A few unmatched voucher labels, to aid diagnosis without dumping all. */
  unmatchedSamples: { uploadId: string; voucher: string; date: string }[]
}

interface FiscalPeriodRow {
  id: string
  period_start: string
  period_end: string
}

interface VoucherRow {
  id: string
  fiscal_period_id: string
  source_voucher_series: string | null
  source_voucher_number: number | null
}

/**
 * A provider file linked to a voucher, normalised across providers. `series`,
 * `number` and `date` locate the target verifikat; `date` is any date inside
 * the voucher's fiscal year (both providers restart numbering every year, so
 * the period scope is essential). Unresolvable references keep null fields
 * and are counted as unmatched.
 */
interface ProviderReceipt {
  /** Provider-side file/upload id — download key + diagnostics label. */
  id: string
  series: string | null
  number: number | null
  date: string | null
  description: string | null
  /** Declared content type when the provider's list carries one (Bokio). */
  contentType: string | null
}

interface ProviderDocumentSource {
  receipts: ProviderReceipt[]
  download(receipt: ProviderReceipt): Promise<{
    bytes: ArrayBuffer
    contentType: string | null
    fileName: string | null
  }>
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/** Find the fiscal period whose date range contains a given date. */
function periodIdForDate(periods: FiscalPeriodRow[], date: string): string | null {
  const period = periods.find((p) => p.period_start <= date && date <= p.period_end)
  return period?.id ?? null
}

/**
 * In-memory key for a verifikat: fiscal period + series + number. Scoping by
 * period is essential — providers reuse voucher numbers across fiscal years.
 */
function voucherKey(periodId: string, series: string, number: number): string {
  return `${periodId}|${series}|${number}`
}

/** Prefer the provider's filename; otherwise synthesise a readable one. */
function fileNameFor(
  receipt: ProviderReceipt,
  providerFileName: string | null,
  contentType: string | null,
): string {
  if (providerFileName) return providerFileName
  const ext = (contentType && EXTENSION_BY_TYPE[contentType]) || 'bin'
  const label =
    receipt.description?.trim() ||
    (receipt.series && receipt.number != null ? `${receipt.series}${receipt.number}` : receipt.id)
  return `${label}.${ext}`
}

/** Bokio: uploads carry a journalEntryId; the voucher index resolves it. */
async function collectBokioSource(
  accessToken: string,
  providerCompanyId: string,
): Promise<ProviderDocumentSource> {
  const client = new BokioClient()
  const [uploads, voucherIndex] = await Promise.all([
    fetchBokioUploads(client, accessToken, providerCompanyId),
    fetchBokioVoucherIndex(client, accessToken, providerCompanyId),
  ])

  // Every upload that carries a journalEntryId is a receipt we're responsible
  // for. Keep them all in scope (don't pre-filter on a resolvable voucher ref)
  // so an upload whose Bokio entry number didn't parse, or resolves to no
  // verifikat, is counted as unmatched rather than silently dropped.
  const receipts: ProviderReceipt[] = uploads
    .filter((u) => u.journalEntryId != null)
    .map((u) => {
      const ref = voucherIndex.get(u.journalEntryId as string)
      return {
        id: u.id,
        series: ref?.series ?? null,
        number: ref?.number ?? null,
        date: ref?.date ?? null,
        description: u.description,
        contentType: u.contentType,
      }
    })

  return {
    receipts,
    async download(receipt) {
      const { bytes, contentType } = await downloadBokioUpload(
        client,
        accessToken,
        providerCompanyId,
        receipt.id,
      )
      // The Bokio download is served as octet-stream — the declared type from
      // the uploads list is the real one.
      return { bytes, contentType: receipt.contentType ?? contentType, fileName: null }
    },
  }
}

/**
 * Fortnox: voucher–file connections carry series + number + financial-year
 * id; /financialyears resolves the id to a date range so the voucher number
 * can be scoped to the right gnubok fiscal period.
 */
async function collectFortnoxSource(accessToken: string): Promise<ProviderDocumentSource> {
  const client = new FortnoxClient()
  const [connections, financialYears] = await Promise.all([
    fetchFortnoxVoucherFileConnections(client, accessToken),
    fetchFortnoxFinancialYears(client, accessToken),
  ])

  const receipts: ProviderReceipt[] = connections.map((c) => {
    const fy = financialYears.get(c.voucherYearId)
    return {
      id: c.fileId,
      series: c.voucherSeries,
      number: c.voucherNumber,
      // Any date inside the financial year scopes the period lookup; the
      // year's start is always inside it. Missing year id → unmatched.
      date: fy?.fromDate ?? null,
      description: c.voucherDescription,
      contentType: null,
    }
  })

  return {
    receipts,
    async download(receipt) {
      return downloadFortnoxArchiveFile(client, accessToken, receipt.id)
    },
  }
}

export async function importProviderDocuments(
  opts: ImportDocumentsOptions,
): Promise<ImportDocumentsResult> {
  const { supabase, companyId, userId, consentId, dryRun = false } = opts

  const resolved = await resolveConsent(companyId, consentId)
  const provider = resolved.consent.provider as string

  const result: ImportDocumentsResult = {
    provider,
    scanned: 0,
    linked: 0,
    skipped: 0,
    unmatched: 0,
    failed: 0,
    dryRun,
    unmatchedSamples: [],
  }

  // Unsupported providers are a no-op rather than an error so a
  // mixed-provider caller can invoke this unconditionally.
  if (!(DOCUMENT_IMPORT_PROVIDERS as readonly string[]).includes(provider)) {
    log.info('document import skipped — provider not supported', { provider })
    return result
  }

  const { accessToken, providerCompanyId } = resolved

  let source: ProviderDocumentSource
  if (provider === 'bokio') {
    if (!providerCompanyId) {
      throw new Error('Consent has no provider_company_id — cannot fetch Bokio uploads')
    }
    source = await collectBokioSource(accessToken, providerCompanyId)
  } else {
    // Fortnox tokens are company-scoped — no provider company id needed.
    source = await collectFortnoxSource(accessToken)
  }

  // ── Bulk reads (one round of paged requests each, no per-item N+1) ──
  // A stable `.order('id')` is required: fetchAllRows pages with `.range()`,
  // and PostgREST paging without a deterministic order can skip or repeat
  // rows once a table exceeds one page (journal_entries crosses 1000 once
  // several years are migrated), which would defeat both resolution and the
  // hash dedup below.
  const [periods, vouchers, existingHashes] = await Promise.all([
    fetchAllRows<FiscalPeriodRow>(({ from, to }) =>
      supabase
        .from('fiscal_periods')
        .select('id, period_start, period_end')
        .eq('company_id', companyId)
        .order('id', { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<VoucherRow>(({ from, to }) =>
      supabase
        .from('journal_entries')
        .select('id, fiscal_period_id, source_voucher_series, source_voucher_number')
        .eq('company_id', companyId)
        .not('source_voucher_number', 'is', null)
        .order('id', { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ sha256_hash: string }>(({ from, to }) =>
      supabase
        .from('document_attachments')
        .select('sha256_hash')
        .eq('company_id', companyId)
        .order('id', { ascending: true })
        .range(from, to),
    ),
  ])

  // Index gnubok verifikat by (period, series, number) for in-memory resolution.
  const journalEntryByKey = new Map<string, string>()
  for (const v of vouchers) {
    if (v.source_voucher_series == null || v.source_voucher_number == null) continue
    journalEntryByKey.set(
      voucherKey(v.fiscal_period_id, v.source_voucher_series, v.source_voucher_number),
      v.id,
    )
  }

  // Content hashes already archived for this company → idempotent skip set.
  const seenHashes = new Set(existingHashes.map((r) => r.sha256_hash))

  const recordUnmatched = (uploadId: string, voucher: string, date: string) => {
    result.unmatched++
    if (result.unmatchedSamples.length < 20) {
      result.unmatchedSamples.push({ uploadId, voucher, date })
    }
  }

  for (const receipt of source.receipts) {
    result.scanned++

    if (receipt.series == null || receipt.number == null || receipt.date == null) {
      // Provider reference didn't resolve (unparseable Bokio entry number, or
      // a Fortnox financial-year id the API didn't return) — can't resolve a
      // target verifikat.
      recordUnmatched(receipt.id, '(unresolved)', receipt.date ?? '')
      continue
    }

    const periodId = periodIdForDate(periods, receipt.date)
    const journalEntryId = periodId
      ? journalEntryByKey.get(voucherKey(periodId, receipt.series, receipt.number))
      : undefined

    if (!journalEntryId) {
      recordUnmatched(receipt.id, `${receipt.series}${receipt.number}`, receipt.date)
      continue
    }

    if (dryRun) {
      // We can resolve the target without spending a download — count it as a
      // would-link so the preview reflects the real plan.
      result.linked++
      continue
    }

    try {
      const { bytes, contentType, fileName } = await source.download(receipt)

      const sha256 = await computeSHA256(bytes)
      if (seenHashes.has(sha256)) {
        result.skipped++
        continue
      }

      // If the resolved type isn't an allowed document type, store without a
      // declared type so uploadDocument skips magic validation rather than
      // rejecting.
      const declaredType =
        contentType && ALLOWED_DOCUMENT_TYPES.includes(contentType) ? contentType : undefined

      await uploadDocument(
        supabase,
        userId,
        companyId,
        { name: fileNameFor(receipt, fileName, contentType), buffer: bytes, type: declaredType },
        { upload_source: 'api', journal_entry_id: journalEntryId },
      )

      seenHashes.add(sha256)
      result.linked++
    } catch (err) {
      result.failed++
      log.error('failed to import a receipt', err as Error, {
        uploadId: receipt.id,
        voucher: `${receipt.series}${receipt.number}`,
      })
    }
  }

  log.info('document import complete', {
    companyId,
    provider,
    dryRun,
    scanned: result.scanned,
    linked: result.linked,
    skipped: result.skipped,
    unmatched: result.unmatched,
    failed: result.failed,
  })

  return result
}
