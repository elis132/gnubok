import { describe, it, expect } from 'vitest'
import { evaluateYearEndChecks } from '@/lib/core/bookkeeping/year-end-checks'
import type {
  YearEndCheckInput,
  SupplierInvoiceForChecks,
} from '@/lib/core/bookkeeping/year-end-checks'
import type { TrialBalanceRow } from '@/types'

function row(
  accountNumber: string,
  net: number,
  accountClass?: number
): TrialBalanceRow {
  return {
    account_number: accountNumber,
    account_name: `Account ${accountNumber}`,
    account_class: accountClass ?? Number(accountNumber[0]),
    opening_debit: 0,
    opening_credit: 0,
    period_debit: net > 0 ? net : 0,
    period_credit: net < 0 ? -net : 0,
    closing_debit: net > 0 ? net : 0,
    closing_credit: net < 0 ? -net : 0,
  }
}

function input(overrides: Partial<YearEndCheckInput> = {}): YearEndCheckInput {
  return {
    rows: [],
    entityType: 'aktiebolag',
    supplierInvoices: [],
    ...overrides,
  }
}

function statusOf(checks: ReturnType<typeof evaluateYearEndChecks>, id: string) {
  return checks.find((c) => c.id === id)?.status
}

describe('evaluateYearEndChecks', () => {
  it('passes a clean set of books', () => {
    const checks = evaluateYearEndChecks(
      input({ rows: [row('1930', 50000), row('3001', -100000)] })
    )
    expect(checks.filter((c) => c.status === 'fail')).toEqual([])
    expect(statusOf(checks, 'obs-konto')).toBe('ok')
    expect(statusOf(checks, 'forbjudet-lan')).toBe('ok')
  })

  it('fails on OBS-konto 2999 with a balance', () => {
    const checks = evaluateYearEndChecks(input({ rows: [row('2999', -1234)] }))
    const check = checks.find((c) => c.id === 'obs-konto')!
    expect(check.status).toBe('fail')
    expect(check.guide).toBe('obs-konto')
  })

  it('fails on owner receivable (förbjudet lån) via 2893 or 1685', () => {
    const via2893 = evaluateYearEndChecks(input({ rows: [row('2893', 25000)] }))
    expect(statusOf(via2893, 'forbjudet-lan')).toBe('fail')

    const via1685 = evaluateYearEndChecks(input({ rows: [row('1685', 10000)] }))
    expect(statusOf(via1685, 'forbjudet-lan')).toBe('fail')
  })

  it('flags 1680 debit as info, not fail', () => {
    const checks = evaluateYearEndChecks(input({ rows: [row('1680', 5000)] }))
    expect(statusOf(checks, 'ovriga-fordringar')).toBe('info')
    expect(statusOf(checks, 'forbjudet-lan')).toBe('ok')
  })

  it('reports untransferred VAT accounts as info', () => {
    const checks = evaluateYearEndChecks(
      input({ rows: [row('2611', -25000), row('2641', 10000)] })
    )
    const check = checks.find((c) => c.id === 'moms-omford')!
    expect(check.status).toBe('info')
    expect(check.guide).toBe('momsredovisning')
  })

  it('fails on negative cash and warns on negative bank', () => {
    const checks = evaluateYearEndChecks(
      input({ rows: [row('1910', -500), row('1930', -20000)] })
    )
    expect(statusOf(checks, 'kassa')).toBe('fail')
    expect(statusOf(checks, 'bank')).toBe('warn')
  })

  it('detects bank-feed duplicate symptoms (1510 credit, 2920 debit)', () => {
    const checks = evaluateYearEndChecks(
      input({ rows: [row('1510', -15000), row('2920', 8000)] })
    )
    expect(statusOf(checks, 'bankfeed-1510')).toBe('fail')
    expect(statusOf(checks, 'bankfeed-2920')).toBe('fail')
  })

  it('warns on parallel tax accounts and oversized skattekonto', () => {
    const checks = evaluateYearEndChecks(
      input({ rows: [row('1630', 90000), row('1640', 30000)] })
    )
    expect(statusOf(checks, 'skattekonto-parallell')).toBe('warn')
    expect(statusOf(checks, 'skattekonto-stort')).toBe('warn')
  })

  it('detects duplicate supplier invoices by supplier + invoice number', () => {
    const invoices: SupplierInvoiceForChecks[] = [
      { id: 'a', supplier_id: 's1', supplier_name: 'Elbolaget AB', supplier_invoice_number: 'F100', total_sek: 5000, invoice_date: '2026-03-01' },
      { id: 'b', supplier_id: 's1', supplier_name: 'Elbolaget AB', supplier_invoice_number: 'F100', total_sek: 5000, invoice_date: '2026-03-05' },
      { id: 'c', supplier_id: 's2', supplier_name: 'Annat AB', supplier_invoice_number: 'F100', total_sek: 5000, invoice_date: '2026-03-01' },
    ]
    const checks = evaluateYearEndChecks(input({ supplierInvoices: invoices }))
    const check = checks.find((c) => c.id === 'dubbla-levfakturor')!
    expect(check.status).toBe('fail')
    expect(check.detail).toContain('1 misstänkta dubbletter')
    expect(check.detail).toContain('Elbolaget AB')
  })

  it('detects duplicates by amount+date when invoice number is missing', () => {
    const invoices: SupplierInvoiceForChecks[] = [
      { id: 'a', supplier_id: 's1', supplier_invoice_number: null, total_sek: 1200, invoice_date: '2026-06-01' },
      { id: 'b', supplier_id: 's1', supplier_invoice_number: null, total_sek: 1200, invoice_date: '2026-06-01' },
    ]
    const checks = evaluateYearEndChecks(input({ supplierInvoices: invoices }))
    expect(statusOf(checks, 'dubbla-levfakturor')).toBe('fail')
  })

  it('warns when wages exist without semesterlöneskuld', () => {
    const withSkuld = evaluateYearEndChecks(
      input({ rows: [row('7210', 300000), row('2920', -36000)] })
    )
    expect(statusOf(withSkuld, 'semesterloneskuld')).toBe('ok')

    const without = evaluateYearEndChecks(input({ rows: [row('7210', 300000)] }))
    expect(statusOf(without, 'semesterloneskuld')).toBe('warn')
  })

  it('warns on pension premiums without särskild löneskatt', () => {
    const checks = evaluateYearEndChecks(input({ rows: [row('7410', 60000)] }))
    const check = checks.find((c) => c.id === 'slp')!
    expect(check.status).toBe('warn')
    expect(check.guide).toBe('tjanstepension')

    const withSlp = evaluateYearEndChecks(
      input({ rows: [row('7410', 60000), row('7531', 14556)] })
    )
    expect(statusOf(withSlp, 'slp')).toBe('ok')
  })

  it('warns on assets without depreciation', () => {
    const checks = evaluateYearEndChecks(input({ rows: [row('1220', 100000)] }))
    expect(statusOf(checks, 'avskrivningar')).toBe('warn')

    const withDep = evaluateYearEndChecks(
      input({ rows: [row('1220', 100000), row('7832', 20000)] })
    )
    expect(statusOf(withDep, 'avskrivningar')).toBe('ok')
  })

  it('reminds AB about unbooked corporate tax on a profitable year', () => {
    const profitable = evaluateYearEndChecks(
      input({ rows: [row('3001', -500000), row('5010', 100000)] })
    )
    expect(statusOf(profitable, 'bolagsskatt')).toBe('info')

    const withTax = evaluateYearEndChecks(
      input({ rows: [row('3001', -500000), row('5010', 100000), row('8910', 82400)] })
    )
    expect(statusOf(withTax, 'bolagsskatt')).toBeUndefined()

    const ef = evaluateYearEndChecks(
      input({ rows: [row('3001', -500000)], entityType: 'enskild_firma' })
    )
    expect(statusOf(ef, 'bolagsskatt')).toBeUndefined()
  })

  it('skips accrual checks when there is no underlying activity', () => {
    const checks = evaluateYearEndChecks(input({ rows: [row('1930', 1000)] }))
    expect(statusOf(checks, 'semesterloneskuld')).toBeUndefined()
    expect(statusOf(checks, 'slp')).toBeUndefined()
    expect(statusOf(checks, 'avskrivningar')).toBeUndefined()
  })
})
