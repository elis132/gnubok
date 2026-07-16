import type { SupabaseClient } from '@supabase/supabase-js'
import { generateTrialBalance } from '@/lib/reports/trial-balance'
import { fetchAllRows } from '@/lib/supabase/fetch-all'
import { roundOre } from '@/lib/bokslut/rounding'
import type { TrialBalanceRow } from '@/types'

/**
 * Content-level year-end checks (bokslutskontroller).
 *
 * Complements validateYearEndReadiness: that function guards the structural
 * invariants (drafts, voucher gaps, trial balance), while these checks look at
 * what the balances actually SAY — the classic pre-bokslut pitfalls an
 * accountant scans for: OBS-konto not cleared, förbjudet lån, missing
 * semesterlöneskuld, assets without depreciation, bank-feed duplicate
 * symptoms, and so on.
 *
 * All checks are advisory (they never block closing) and each finding links a
 * booking-guides id (gnubok_how_to_book) with the fix pattern. Detail texts
 * stay Swedish per the engine-domain i18n rule.
 */

export type YearEndCheckStatus = 'ok' | 'info' | 'warn' | 'fail'

export interface YearEndCheck {
  id: string
  title: string
  status: YearEndCheckStatus
  detail: string
  /** booking-guides id with the fix pattern (see gnubok_how_to_book) */
  guide?: string
}

export interface SupplierInvoiceForChecks {
  id: string
  supplier_id: string | null
  supplier_name?: string | null
  supplier_invoice_number: string | null
  total_sek: number | null
  invoice_date: string | null
}

export interface YearEndCheckInput {
  rows: TrialBalanceRow[]
  entityType: string
  supplierInvoices: SupplierInvoiceForChecks[]
}

const TOLERANCE = 0.005

function formatSek(amount: number): string {
  return `${roundOre(amount).toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr`
}

/**
 * Evaluate the checks on already-fetched data. Pure — unit-testable without a
 * database. Balance convention follows the trial balance: net = debit − credit,
 * so liabilities carry negative net when they have the expected credit balance.
 */
export function evaluateYearEndChecks(input: YearEndCheckInput): YearEndCheck[] {
  const { rows, entityType, supplierInvoices } = input

  const net = new Map<number, number>()
  for (const row of rows) {
    const num = Number.parseInt(row.account_number, 10)
    if (!Number.isFinite(num)) continue
    net.set(num, (net.get(num) ?? 0) + row.closing_debit - row.closing_credit)
  }

  const ub = (account: number) => roundOre(net.get(account) ?? 0)
  const sumRange = (from: number, to: number) => {
    let sum = 0
    for (const [account, value] of net) {
      if (account >= from && account <= to) sum += value
    }
    return roundOre(sum)
  }

  const checks: YearEndCheck[] = []
  const add = (
    id: string,
    title: string,
    status: YearEndCheckStatus,
    detail: string,
    guide?: string
  ) => checks.push({ id, title, status, detail, guide })

  // ── Balance-sheet hygiene ──
  const obs = ub(2999)
  add(
    'obs-konto',
    'OBS-kontot (2999) nollställt',
    obs === 0 ? 'ok' : 'fail',
    obs === 0
      ? '2999 är 0.'
      : `2999 har saldo ${formatSek(Math.abs(obs))} — måste utredas och nollställas före bokslut.`,
    obs === 0 ? undefined : 'obs-konto'
  )

  // 2893/1685 is by definition owner/related-party → fail. 1680 (other
  // short-term receivables) often carries legitimate items → info only.
  const agarFordran = roundOre(ub(2893) + ub(1685))
  add(
    'forbjudet-lan',
    'Ingen fordran på ägaren (2893/1685)',
    agarFordran > TOLERANCE ? 'fail' : 'ok',
    agarFordran > TOLERANCE
      ? `2893/1685 visar fordran på ägare/närstående ${formatSek(agarFordran)} — förbjudet lån i AB (ABL 21 kap), beskattas som lön (IL 11:45) även om det återbetalas efter årsskiftet (HFD 2015:8). Rätta som decemberlön + AGI-rättelse medan bokslutet är öppet.`
      : 'Inget debetsaldo mot ägare/närstående.',
    agarFordran > TOLERANCE ? 'forbjudet-lan-rattelse' : undefined
  )

  const ovrFordran = ub(1680)
  if (ovrFordran > TOLERANCE) {
    add(
      'ovriga-fordringar',
      'Övriga kortfristiga fordringar (1680) — kontrollera motparter',
      'info',
      `1680 har debetsaldo ${formatSek(ovrFordran)}. Affärsfordringar (utlägg, depositioner, lån till externa bolag) är OK — men poster mot ägare/styrelse/närstående är förbjudna lån och ska flyttas till 1685 och regleras.`,
      'forbjudet-lan-rattelse'
    )
  }

  const vatNet = sumRange(2610, 2649)
  add(
    'moms-omford',
    'Momskonton omförda (2611–2649 → 2650)',
    Math.abs(vatNet) < TOLERANCE ? 'ok' : 'info',
    Math.abs(vatNet) < TOLERANCE
      ? 'Momskontona är nollställda.'
      : `Momskontona 2610–2649 bär netto ${formatSek(vatNet)}. Normalt om sista periodens momsdeklaration inte är omförd ännu — ska nollställas mot 2650 i bokslutet.`,
    Math.abs(vatNet) < TOLERANCE ? undefined : 'momsredovisning'
  )

  const kassa = ub(1910)
  add(
    'kassa',
    'Kassan (1910) inte negativ',
    kassa < -TOLERANCE ? 'fail' : 'ok',
    kassa < -TOLERANCE
      ? `1910 är ${formatSek(kassa)} — en kassa kan inte vara negativ; felbokning trolig.`
      : 'OK.',
    kassa < -TOLERANCE ? 'felrattning' : undefined
  )

  const bank = ub(1930)
  add(
    'bank',
    'Banken (1930) inte negativ',
    bank < -TOLERANCE ? 'warn' : 'ok',
    bank < -TOLERANCE
      ? `1930 är ${formatSek(bank)} — utnyttjad checkkredit ska omklassas till 2330 i bokslutet.`
      : 'OK.',
    bank < -TOLERANCE ? 'banklan' : undefined
  )

  // ── Bank-feed duplicate symptoms ──
  const ar1510 = ub(1510)
  if (ar1510 < -1) {
    add(
      'bankfeed-1510',
      'Kundfordringar har KREDITSALDO',
      'fail',
      `1510 är ${formatSek(ar1510)} — kundbetalningar bokade utan motsvarande fakturadebet. Klassiskt symtom på att bankflödet bokfört insättningar samtidigt som betalningsregistreringen bokfört samma pengar. Matcha bankens insättningsrader mot verifikaten och reversera dubbletterna.`,
      'bankfeed-dubbletter'
    )
  }

  const semNet = sumRange(2910, 2929)
  if (semNet > 1) {
    add(
      'bankfeed-2920',
      'Semesterlöneskulden har DEBETSALDO',
      'fail',
      `2910–2929 är netto ${formatSek(semNet)} debet — en skuld kan inte vara negativ. Vanlig orsak: bankflödet har bokfört nettolöneutbetalningar mot 2920 fast lönekörningen redan krediterat 1930. Reversera dubbletterna; kvar ska vara intjänad ej uttagen semester.`,
      'bankfeed-dubbletter'
    )
  }

  if (Math.abs(ub(1630)) > TOLERANCE && Math.abs(ub(1640)) > TOLERANCE) {
    add(
      'skattekonto-parallell',
      'Två skattekontokonton används parallellt',
      'warn',
      `Både 1630 (${formatSek(ub(1630))}) och 1640 (${formatSek(ub(1640))}) har saldo — insättningar/dragningar har bokats på olika konton olika perioder. Slå ihop till 1630 och stäm av mot Skatteverkets kontoutdrag.`,
      'skattekonto'
    )
  }

  const skattekonto = roundOre(ub(1630) + ub(1640))
  if (skattekonto > 100000) {
    add(
      'skattekonto-stort',
      'Skattekontosaldot är misstänkt stort',
      'warn',
      `1630+1640 = ${formatSek(skattekonto)}. Kontrollera mot Skatteverkets kontoutdrag — ett vanligt fel är att bankens leverantörsbetalningsklumpar (LBE via bankgirot) felrubricerats som skatteinbetalningar och bokförts D 1630, trots att de var betalningar av leverantörsfakturor.`,
      'bankfeed-dubbletter'
    )
  }

  // ── Duplicate-registered supplier invoices ──
  const seen = new Map<string, SupplierInvoiceForChecks>()
  const dupes: string[] = []
  for (const invoice of supplierInvoices) {
    const total = Number(invoice.total_sek ?? 0)
    if (!total || !invoice.supplier_id) continue
    const key = invoice.supplier_invoice_number
      ? `${invoice.supplier_id}|${invoice.supplier_invoice_number}`
      : `${invoice.supplier_id}|${total}|${invoice.invoice_date}`
    const prev = seen.get(key)
    if (prev) {
      const label = invoice.supplier_name ? `${invoice.supplier_name} ` : ''
      dupes.push(
        `${label}${formatSek(total)} (${invoice.supplier_invoice_number ? `fakturanr ${invoice.supplier_invoice_number}` : invoice.invoice_date})`
      )
    } else {
      seen.set(key, invoice)
    }
  }
  if (dupes.length > 0) {
    add(
      'dubbla-levfakturor',
      'Dubbelregistrerade leverantörsfakturor',
      'fail',
      `${dupes.length} misstänkta dubbletter (samma leverantör + fakturanummer/belopp+datum): ${dupes.slice(0, 5).join(' · ')}${dupes.length > 5 ? ` … +${dupes.length - 5} till` : ''}. OBS: verifiera innan åtgärd — återkommande avier (försäkring/abonnemang) delar ofta fakturanummer mellan månader. Äkta dubblett där bara ena betalningen är verklig: makulera + reversera kostnaden.`,
      'bankfeed-dubbletter'
    )
  } else {
    add(
      'dubbla-levfakturor',
      'Inga dubbelregistrerade leverantörsfakturor',
      'ok',
      'Inga leverantörsfakturor med samma fakturanummer/belopp+datum.'
    )
  }

  // ── P&L-driven accrual checks ──
  // Result accounts have no opening balance mid-lifecycle, so closing net on
  // class 7 rows equals the year's booked amount (debit-positive for costs).
  const wages = sumRange(7000, 7299)
  const semSkuld = roundOre(-sumRange(2910, 2929))
  if (wages > TOLERANCE) {
    add(
      'semesterloneskuld',
      'Semesterlöneskuld bokförd',
      semSkuld > TOLERANCE ? 'ok' : 'warn',
      semSkuld > TOLERANCE
        ? `Löner ${formatSek(wages)} och semesterskuld ${formatSek(semSkuld)} finns.`
        : `Löner ${formatSek(wages)} är bokförda men 2910–2929 är tomma — intjänad ej uttagen semester ska skuldföras (schablon 12 %).`,
      semSkuld > TOLERANCE ? undefined : 'semesterloneskuld'
    )
  }

  const pension = sumRange(7410, 7419)
  const slpKostnad = sumRange(7530, 7539)
  const slpSkuld = roundOre(-sumRange(2510, 2519))
  if (pension > 1000) {
    add(
      'slp',
      'Särskild löneskatt på pension (SLP) bokförd',
      slpKostnad > TOLERANCE || slpSkuld > TOLERANCE ? 'ok' : 'warn',
      slpKostnad > TOLERANCE
        ? `Pension ${formatSek(pension)} med SLP ${formatSek(slpKostnad)}.`
        : `Pensionspremier ${formatSek(pension)} utan bokförd SLP (24,26 %) — vanlig bokslutsmiss.`,
      slpKostnad > TOLERANCE || slpSkuld > TOLERANCE ? undefined : 'tjanstepension'
    )
  }

  const assets = roundOre(sumRange(1200, 1259) + sumRange(1100, 1119))
  const depreciation = sumRange(7810, 7899)
  if (assets > TOLERANCE) {
    add(
      'avskrivningar',
      'Avskrivningar bokförda',
      depreciation > TOLERANCE ? 'ok' : 'warn',
      depreciation > TOLERANCE
        ? `Anläggningstillgångar ${formatSek(assets)} med årets avskrivningar ${formatSek(depreciation)}.`
        : `Anläggningstillgångar ${formatSek(assets)} men inga avskrivningar (78xx) bokförda i år.`,
      depreciation > TOLERANCE ? undefined : 'avskrivningar'
    )
  }

  // Corporate tax reminder (AB only): the closing entry itself zeroes class
  // 3–8, but skatt (8910/2512) must be booked as one of the last manual steps
  // BEFORE running year-end. Result net is credit-positive when profitable.
  if (entityType === 'aktiebolag') {
    const resultNet = roundOre(-sumRange(3000, 8989))
    const skatt = sumRange(8910, 8919)
    if (resultNet > TOLERANCE && Math.abs(skatt) < TOLERANCE) {
      add(
        'bolagsskatt',
        'Bolagsskatt bokförd',
        'info',
        `Preliminärt resultat ${formatSek(resultNet)} men ingen skattekostnad (8910/2512) är bokförd — skatten bokförs efter bokslutsdispositionerna, innan året stängs.`,
        'skatt-arets-resultat'
      )
    }
  }

  return checks
}

/**
 * Fetch balances + supplier invoices for a fiscal period and run the checks.
 * Read-only. Advisory — callers must not treat findings as blockers.
 */
export async function runYearEndContentChecks(
  supabase: SupabaseClient,
  companyId: string,
  fiscalPeriodId: string
): Promise<YearEndCheck[]> {
  const { data: period } = await supabase
    .from('fiscal_periods')
    .select('period_end')
    .eq('id', fiscalPeriodId)
    .eq('company_id', companyId)
    .single()

  if (!period) {
    throw new Error('Fiscal period not found')
  }

  // Sequential on purpose: Promise.all leaves sibling rejections unhandled
  // when the first fetch fails, and this path is not latency-sensitive.
  const { rows } = await generateTrialBalance(supabase, companyId, fiscalPeriodId)

  const { data: settings } = await supabase
    .from('company_settings')
    .select('entity_type')
    .eq('company_id', companyId)
    .single()

  const invoiceRows = await fetchAllRows<
    Omit<SupplierInvoiceForChecks, 'supplier_name'> & { supplier: { name: string } | null }
  >(({ from, to }) =>
    supabase
      .from('supplier_invoices')
      .select('id, supplier_id, supplier_invoice_number, total_sek, invoice_date, supplier:suppliers(name)')
      .eq('company_id', companyId)
      .lte('invoice_date', period.period_end)
      .in('status', ['registered', 'approved', 'paid', 'partially_paid', 'overdue', 'disputed'])
      .order('id', { ascending: true })
      .range(from, to)
  )

  return evaluateYearEndChecks({
    rows,
    entityType: settings?.entity_type ?? 'aktiebolag',
    supplierInvoices: invoiceRows.map(({ supplier, ...rest }) => ({
      ...rest,
      supplier_name: supplier?.name ?? null,
    })),
  })
}
