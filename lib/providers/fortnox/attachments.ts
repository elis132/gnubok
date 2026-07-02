import type { FortnoxClient } from './client';

/**
 * Fortnox voucher underlag (attachment) resource config + fetchers.
 *
 * Fortnox links archive files to vouchers via three endpoints:
 *   - GET /3/voucherfileconnections — list of { FileId, VoucherSeries,
 *     VoucherNumber, VoucherYear }
 *   - GET /3/financialyears         — resolves the VoucherYear id to its
 *     date range
 *   - GET /3/archive/{fileId}       — raw bytes; Content-Type and
 *     Content-Disposition carry the file's type and name
 *
 * `VoucherYear` is the *financial year id*, not a calendar year. Resolving a
 * connection to a gnubok verifikat therefore goes: financial-year id → date
 * range → gnubok fiscal period → (period, series, number) lookup against the
 * SIE-preserved journal_entries.source_voucher_series/source_voucher_number.
 */

const VOUCHER_FILE_CONNECTIONS_PATH = '/voucherfileconnections';
const FINANCIAL_YEARS_PATH = '/financialyears';
const ARCHIVE_PATH = '/archive';

/** Fortnox caps `limit` at 500. */
const PAGE_SIZE = 500;

export interface FortnoxVoucherFileConnection {
  /** Archive file GUID — download key for /archive/{fileId}. */
  fileId: string;
  /** Voucher series letter(s), e.g. "A". */
  voucherSeries: string;
  /** Voucher number within the series and financial year. */
  voucherNumber: number;
  /** Fortnox financial year id (NOT a calendar year). */
  voucherYearId: number;
  voucherDescription: string | null;
}

export interface FortnoxFinancialYear {
  id: number;
  /** YYYY-MM-DD */
  fromDate: string;
  /** YYYY-MM-DD */
  toDate: string;
}

/**
 * Page every voucher–file connection for the company the token is scoped to.
 * Rows with missing/malformed key fields are dropped — they can't be resolved
 * to a verifikat anyway.
 */
export async function fetchFortnoxVoucherFileConnections(
  client: FortnoxClient,
  accessToken: string,
): Promise<FortnoxVoucherFileConnection[]> {
  const raw = await client.getPaginated<Record<string, unknown>>(
    accessToken,
    VOUCHER_FILE_CONNECTIONS_PATH,
    'VoucherFileConnections',
    { pageSize: PAGE_SIZE },
  );

  const connections: FortnoxVoucherFileConnection[] = [];
  for (const row of raw) {
    const fileId = typeof row['FileId'] === 'string' ? row['FileId'] : null;
    const voucherSeries = typeof row['VoucherSeries'] === 'string' ? row['VoucherSeries'] : null;
    const voucherNumber = Number(row['VoucherNumber']);
    const voucherYearId = Number(row['VoucherYear']);
    if (!fileId || !voucherSeries || !Number.isFinite(voucherNumber) || !Number.isFinite(voucherYearId)) {
      continue;
    }
    connections.push({
      fileId,
      voucherSeries,
      voucherNumber,
      voucherYearId,
      voucherDescription:
        typeof row['VoucherDescription'] === 'string' ? row['VoucherDescription'] : null,
    });
  }
  return connections;
}

/**
 * Build the financial-year id → date-range index needed to scope a voucher
 * number to the right fiscal year (Fortnox restarts numbering every year).
 */
export async function fetchFortnoxFinancialYears(
  client: FortnoxClient,
  accessToken: string,
): Promise<Map<number, FortnoxFinancialYear>> {
  const response = await client.get<Record<string, unknown>>(accessToken, FINANCIAL_YEARS_PATH);
  const rows = (response['FinancialYears'] as Record<string, unknown>[] | undefined) ?? [];

  const index = new Map<number, FortnoxFinancialYear>();
  for (const row of rows) {
    const id = Number(row['Id']);
    const fromDate = typeof row['FromDate'] === 'string' ? row['FromDate'] : null;
    const toDate = typeof row['ToDate'] === 'string' ? row['ToDate'] : null;
    if (!Number.isFinite(id) || !fromDate || !toDate) continue;
    index.set(id, { id, fromDate, toDate });
  }
  return index;
}

/** Download a single archive file's bytes + metadata. */
export function downloadFortnoxArchiveFile(
  client: FortnoxClient,
  accessToken: string,
  fileId: string,
): Promise<{ bytes: ArrayBuffer; contentType: string | null; fileName: string | null }> {
  return client.getFile(accessToken, `${ARCHIVE_PATH}/${encodeURIComponent(fileId)}`);
}
