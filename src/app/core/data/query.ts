import type {
  AvailabilityInfo,
  Copy,
  Fine,
  FineBreakdown,
  FineStep,
  Hold,
  Loan,
  LoanStatus,
  QueueEntry,
  Reader,
  ReaderProfile,
  Rules,
  SeriesPoint,
  Subject,
  Work,
} from './types'

/**
 * Regras de negócio da biblioteca.
 *
 * Tudo aqui é função pura sobre as listas da store. Duas convenções valem para
 * o arquivo inteiro:
 *
 * 1. **O "agora" entra por parâmetro.** Nenhuma derivação chama `Date.now()`
 *    mais de uma vez: quem precisa da hora resolve uma vez, no topo, e passa
 *    adiante. Duas leituras do relógio dentro do mesmo cálculo já produziram
 *    resultado inconsistente em template anterior.
 * 2. **Nada de campo gravado onde cabe derivação.** Disponibilidade sai da
 *    contagem de exemplares; multa sai da conta com memória; situação do
 *    empréstimo sai da comparação de datas.
 */

export const DAY_MS = 86_400_000

// ---- Buscas simples -----------------------------------------------------

export const workById = (list: Work[], id: number) => list.find((w) => w.id === id)
export const workBySlug = (list: Work[], slug: string) => list.find((w) => w.slug === slug)
export const copyById = (list: Copy[], id: number) => list.find((c) => c.id === id)
export const copyByTombo = (list: Copy[], tombo: string) =>
  list.find((c) => c.tombo.toLowerCase() === tombo.trim().toLowerCase())
export const readerById = (list: Reader[], id: number) => list.find((r) => r.id === id)
export const subjectById = (list: Subject[], id: number) => list.find((s) => s.id === id)
export const subjectBySlug = (list: Subject[], slug: string) => list.find((s) => s.slug === slug)
export const loanById = (list: Loan[], id: number) => list.find((l) => l.id === id)
export const holdById = (list: Hold[], id: number) => list.find((h) => h.id === id)
export const fineOfLoan = (list: Fine[], loanId: number) => list.find((f) => f.loanId === loanId)

/** Dia (meia-noite local) de um instante, para agrupar por data. */
export function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Diferença em dias corridos entre dois instantes, arredondada para baixo. */
export function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((startOfDay(toMs) - startOfDay(fromMs)) / DAY_MS)
}

// =========================================================================
// 1. Prazo por perfil
// =========================================================================

export interface TermApplied {
  profile: ReaderProfile
  days: number
  maxItems: number
  maxRenewals: number
  dueAt: string
  /** O vencimento caiu num domingo e foi empurrado para segunda. */
  skippedSunday: boolean
}

/**
 * Vencimento a partir do perfil do leitor.
 *
 * `from + rules.term[profile].days`, pulando o domingo — a biblioteca não abre
 * e devolver na segunda não pode gerar multa. O `skippedSunday` existe para a
 * tela poder dizer que a regra foi aplicada, em vez de só mostrar a data.
 */
export function dueDateFor(profile: ReaderProfile, from: string | number, rules: Rules): TermApplied {
  const term = rules.term[profile]
  const fromMs = typeof from === 'number' ? from : new Date(from).getTime()

  const due = new Date(fromMs + term.days * DAY_MS)
  const skippedSunday = due.getDay() === 0
  if (skippedSunday) due.setDate(due.getDate() + 1)
  // Devolução até o fim do expediente do dia do vencimento.
  due.setHours(19, 0, 0, 0)

  return {
    profile,
    days: term.days,
    maxItems: term.maxItems,
    maxRenewals: term.maxRenewals,
    dueAt: due.toISOString(),
    skippedSunday,
  }
}

// =========================================================================
// 2. Obra × exemplar — a disponibilidade é derivada
// =========================================================================

/** Empréstimos ainda não devolvidos. */
export function activeLoans(loans: Loan[]): Loan[] {
  return loans.filter((l) => l.returnedAt === null)
}

/** Empréstimo ativo de um exemplar, se houver. */
export function activeLoanOfCopy(loans: Loan[], copyId: number): Loan | undefined {
  return loans.find((l) => l.copyId === copyId && l.returnedAt === null)
}

export function copiesOfWork(copies: Copy[], workId: number): Copy[] {
  return copies.filter((c) => c.workId === workId)
}

/**
 * Exemplares livres da obra: os que estão em `acervo` **menos** os que têm
 * empréstimo ativo. É esta contagem que responde "tem para levar?" — a obra
 * nunca guarda um campo `disponivel`.
 */
export function availableCopies(copies: Copy[], loans: Loan[], workId: number): Copy[] {
  const busy = new Set(activeLoans(loans).map((l) => l.copyId))
  return copiesOfWork(copies, workId).filter((c) => c.state === 'acervo' && !busy.has(c.id))
}

export function availabilityOf(copies: Copy[], loans: Loan[], workId: number): AvailabilityInfo {
  const list = copiesOfWork(copies, workId)
  const busy = new Set(activeLoans(loans).map((l) => l.copyId))
  return {
    total: list.length,
    available: list.filter((c) => c.state === 'acervo' && !busy.has(c.id)).length,
    onLoan: list.filter((c) => c.state === 'emprestado' || busy.has(c.id)).length,
    maintenance: list.filter((c) => c.state === 'manutencao').length,
    lost: list.filter((c) => c.state === 'extraviado').length,
  }
}

export function isAvailable(copies: Copy[], loans: Loan[], workId: number): boolean {
  return availableCopies(copies, loans, workId).length > 0
}

/** Situação real do exemplar: o objeto e o empréstimo ativo, juntos. */
export function copyStateOf(copy: Copy, loans: Loan[]): Copy['state'] {
  if (copy.state === 'manutencao' || copy.state === 'extraviado') return copy.state
  return activeLoanOfCopy(loans, copy.id) ? 'emprestado' : 'acervo'
}

// =========================================================================
// 3. Empréstimo — situação e atraso derivados
// =========================================================================

/** Situação do empréstimo na data consultada. Nunca gravada. */
export function loanStatus(loan: Loan, now: number): LoanStatus {
  if (loan.returnedAt !== null) return 'devolvido'
  return new Date(loan.dueAt).getTime() < now ? 'atrasado' : 'ativo'
}

/** Dias de atraso: até a devolução, se houve; até `now`, se ainda está fora. */
export function lateDaysOf(loan: Loan, now: number): number {
  const due = new Date(loan.dueAt).getTime()
  const end = loan.returnedAt ? new Date(loan.returnedAt).getTime() : now
  const diff = daysBetween(due, end)
  return diff > 0 ? diff : 0
}

/** Dias que faltam para vencer (negativo quando já venceu). */
export function daysLeft(loan: Loan, now: number): number {
  return daysBetween(now, new Date(loan.dueAt).getTime())
}

export function loansOfReader(loans: Loan[], readerId: number): Loan[] {
  return loans.filter((l) => l.readerId === readerId).sort((a, b) => b.lentAt.localeCompare(a.lentAt))
}

export function activeLoansOfReader(loans: Loan[], readerId: number): Loan[] {
  return loansOfReader(loans, readerId).filter((l) => l.returnedAt === null)
}

export function loansOfWork(loans: Loan[], copies: Copy[], workId: number): Loan[] {
  const ids = new Set(copiesOfWork(copies, workId).map((c) => c.id))
  return loans.filter((l) => ids.has(l.copyId)).sort((a, b) => b.lentAt.localeCompare(a.lentAt))
}

export function overdueLoans(loans: Loan[], now: number): Loan[] {
  return activeLoans(loans)
    .filter((l) => new Date(l.dueAt).getTime() < now)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
}

/** Empréstimos que vencem dentro dos próximos `days` dias. */
export function dueSoon(loans: Loan[], days: number, now: number): Loan[] {
  const limit = now + days * DAY_MS
  return activeLoans(loans)
    .filter((l) => {
      const due = new Date(l.dueAt).getTime()
      return due >= now && due <= limit
    })
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
}

// =========================================================================
// 4. Renovação — recusada por fila, limite ou atraso
// =========================================================================

/**
 * Pode renovar?
 *
 * A recusa mais característica da biblioteca é a **fila**: se a obra tem
 * reserva ativa, o exemplar precisa voltar para a próxima pessoa, e a resposta
 * diz quantas estão esperando. Depois vêm limite de renovações e atraso.
 */
export function canRenew(
  loans: Loan[],
  holds: Hold[],
  copies: Copy[],
  readers: Reader[],
  rules: Rules,
  loanId: number,
  now: number
) {
  const loan = loanById(loans, loanId)
  if (!loan) return { ok: false, reason: 'devolvido' as const }
  if (loan.returnedAt !== null) return { ok: false, reason: 'devolvido' as const }

  const copy = copyById(copies, loan.copyId)
  const reader = readerById(readers, loan.readerId)
  if (!copy || !reader) return { ok: false, reason: 'devolvido' as const }

  const term = rules.term[reader.profile]

  // 1) Fila de reserva na obra — a regra que separa biblioteca de admin genérico.
  const waiting = holds.filter(
    (h) => h.workId === copy.workId && (h.status === 'fila' || h.status === 'disponivel')
  ).length
  if (waiting > 0) return { ok: false, reason: 'fila' as const, waiting }

  // 2) Limite de renovações do perfil.
  if (loan.renewals >= term.maxRenewals) {
    return { ok: false, reason: 'limite' as const, used: loan.renewals, max: term.maxRenewals }
  }

  // 3) Empréstimo em atraso: primeiro devolve (e acerta a multa).
  const late = lateDaysOf(loan, now)
  if (late > 0) return { ok: false, reason: 'atrasado' as const, lateDays: late }

  // A renovação conta a partir do vencimento atual, não de hoje.
  const applied = dueDateFor(reader.profile, new Date(loan.dueAt).getTime(), rules)
  return {
    ok: true,
    used: loan.renewals,
    max: term.maxRenewals,
    nextDueAt: applied.dueAt,
  }
}

// =========================================================================
// 5. Multa — derivada, com memória linha a linha
// =========================================================================

const money = (v: number) => Math.round(v * 100) / 100

/**
 * `min(dias de atraso × multa/dia, valor de reposição)`, zero para perfil
 * isento. O valor **nunca** é gravado: o registro de multa guarda só o
 * desfecho (aberta/paga/isenta) e a conta é refeita na data consultada,
 * devolvendo os passos para a tela mostrar a memória do cálculo.
 */
export function fineFor(
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  readers: Reader[],
  rules: Rules,
  loanId: number,
  at: number
): FineBreakdown {
  const empty: FineBreakdown = {
    loanId,
    lateDays: 0,
    perDay: rules.finePerDay,
    subtotal: 0,
    cap: 0,
    capApplied: false,
    exempt: false,
    amount: 0,
    steps: [],
  }

  const loan = loanById(loans, loanId)
  if (!loan) return empty

  const copy = copyById(copies, loan.copyId)
  const work = copy ? workById(works, copy.workId) : undefined
  const reader = readerById(readers, loan.readerId)
  if (!copy || !work || !reader) return empty

  const lateDays = lateDaysOf(loan, at)
  const cap = work.replacementValue
  const perDay = rules.finePerDay
  const exempt = rules.fineExempt.includes(reader.profile)
  const subtotal = money(lateDays * perDay)
  const capApplied = !exempt && lateDays > 0 && subtotal > cap
  const amount = exempt ? 0 : Math.min(subtotal, cap)

  const steps: FineStep[] = []
  if (lateDays === 0) return { ...empty, cap, perDay }

  steps.push({ key: 'days', value: String(lateDays) })
  steps.push({ key: 'perDay', value: String(perDay) })
  steps.push({ key: 'subtotal', value: String(subtotal) })
  steps.push({ key: 'cap', value: String(cap) })
  if (capApplied) steps.push({ key: 'capApplied', value: String(cap) })
  if (exempt) steps.push({ key: 'exempt', value: reader.profile })

  return { loanId, lateDays, perDay, subtotal, cap, capApplied, exempt, amount: money(amount), steps }
}

/** Débito em aberto do leitor: soma das multas `aberta` dos seus empréstimos. */
export function readerDebt(
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  readers: Reader[],
  fines: Fine[],
  rules: Rules,
  readerId: number,
  at: number
): number {
  const mine = new Set(loansOfReader(loans, readerId).map((l) => l.id))
  let total = 0
  for (const fine of fines) {
    if (fine.status !== 'aberta' || !mine.has(fine.loanId)) continue
    total += fineFor(loans, copies, works, readers, rules, fine.loanId, at).amount
  }
  return money(total)
}

export interface FineRow {
  fine: Fine
  loan: Loan
  reader: Reader
  work: Work
  copy: Copy
  breakdown: FineBreakdown
}

/** Multas com tudo o que a tela precisa — inclusive o valor recalculado. */
export function fineRows(
  fines: Fine[],
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  readers: Reader[],
  rules: Rules,
  at: number
): FineRow[] {
  const out: FineRow[] = []
  for (const fine of fines) {
    const loan = loanById(loans, fine.loanId)
    if (!loan) continue
    const copy = copyById(copies, loan.copyId)
    const work = copy ? workById(works, copy.workId) : undefined
    const reader = readerById(readers, loan.readerId)
    if (!copy || !work || !reader) continue
    out.push({
      fine,
      loan,
      reader,
      work,
      copy,
      breakdown: fineFor(loans, copies, works, readers, rules, fine.loanId, at),
    })
  }
  return out.sort((a, b) => b.loan.dueAt.localeCompare(a.loan.dueAt))
}

/** Total em aberto na biblioteca, recalculado na data consultada. */
export function openFineTotal(
  fines: Fine[],
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  readers: Reader[],
  rules: Rules,
  at: number
): number {
  let total = 0
  for (const fine of fines) {
    if (fine.status !== 'aberta') continue
    total += fineFor(loans, copies, works, readers, rules, fine.loanId, at).amount
  }
  return money(total)
}

// =========================================================================
// 6. Fila de reservas com validade
// =========================================================================

/** Reservas em `fila` da obra, na ordem de chegada, com a posição de cada uma. */
export function holdQueue(holds: Hold[], workId: number): QueueEntry[] {
  return holds
    .filter((h) => h.workId === workId && h.status === 'fila')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((hold, i) => ({ hold, position: i + 1 }))
}

/** Reserva já separada no balcão, esperando o leitor buscar. */
export function readyHold(holds: Hold[], workId: number): Hold | undefined {
  return holds.find((h) => h.workId === workId && h.status === 'disponivel')
}

/** Quantas pessoas a obra tem esperando (fila + separada no balcão). */
export function waitingCount(holds: Hold[], workId: number): number {
  return holds.filter((h) => h.workId === workId && (h.status === 'fila' || h.status === 'disponivel')).length
}

export function holdsOfReader(holds: Hold[], readerId: number): Hold[] {
  return holds.filter((h) => h.readerId === readerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Posição do leitor na fila da obra (0 quando não está na fila). */
export function positionOf(holds: Hold[], workId: number, readerId: number): number {
  const entry = holdQueue(holds, workId).find((e) => e.hold.readerId === readerId)
  return entry ? entry.position : 0
}

export function holdExpired(hold: Hold, at: number): boolean {
  return hold.status === 'disponivel' && hold.expiresAt !== null && new Date(hold.expiresAt).getTime() < at
}

export interface PromotionResult {
  holds: Hold[]
  /** A reserva que passou a "disponível para retirada" nesta chamada. */
  promoted: Hold | null
  /** Reservas que perderam a validade e cederam a vez. */
  expired: Hold[]
}

/**
 * Move a fila da obra na data recebida.
 *
 * Primeiro as reservas `disponivel` vencidas viram `expirada` — quem não
 * buscou cede a vez. Depois, se sobrou exemplar separado e ninguém está com a
 * reserva em mãos, a primeira da fila vira `disponivel` e vale
 * `rules.holdValidDays` dias.
 *
 * Função pura sobre `at`: o resultado não depende do relógio de quem chamou,
 * então a mesma devolução reproduz sempre a mesma fila.
 */
export function promoteHold(holds: Hold[], workId: number, at: number, rules: Rules): PromotionResult {
  const expired: Hold[] = []

  let next = holds.map((h) => {
    if (h.workId !== workId) return h
    if (holdExpired(h, at)) {
      const updated: Hold = { ...h, status: 'expirada' }
      expired.push(updated)
      return updated
    }
    return h
  })

  // Ainda há alguém com a reserva separada no balcão: a fila não anda.
  const stillReady = next.some((h) => h.workId === workId && h.status === 'disponivel')
  if (stillReady) return { holds: next, promoted: null, expired }

  const first = next
    .filter((h) => h.workId === workId && h.status === 'fila')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]
  if (!first) return { holds: next, promoted: null, expired }

  const promoted: Hold = {
    ...first,
    status: 'disponivel',
    readyAt: new Date(at).toISOString(),
    expiresAt: new Date(at + rules.holdValidDays * DAY_MS).toISOString(),
  }
  next = next.map((h) => (h.id === promoted.id ? promoted : h))

  return { holds: next, promoted, expired }
}

/** Passa a fila de todas as obras — usado ao abrir a área do bibliotecário. */
export function refreshAllHolds(holds: Hold[], at: number, rules: Rules): PromotionResult {
  const workIds = Array.from(new Set(holds.map((h) => h.workId)))
  let list = holds
  const expired: Hold[] = []
  let promoted: Hold | null = null

  for (const workId of workIds) {
    const step = promoteHold(list, workId, at, rules)
    list = step.holds
    expired.push(...step.expired)
    if (step.promoted && !promoted) promoted = step.promoted
  }

  return { holds: list, promoted, expired }
}

/** Dias que faltam para a reserva separada perder a validade. */
export function holdDaysLeft(hold: Hold, at: number): number {
  if (!hold.expiresAt) return 0
  return daysBetween(at, new Date(hold.expiresAt).getTime())
}

// =========================================================================
// Busca no acervo
// =========================================================================

export type CatalogSort = 'recent' | 'title' | 'author' | 'year' | 'popular'

export interface CatalogFilters {
  term: string
  subjectId: number | null
  language: string
  year: string
  onlyAvailable: boolean
  sort: CatalogSort
}

export const EMPTY_FILTERS: CatalogFilters = {
  term: '',
  subjectId: null,
  language: '',
  year: '',
  onlyAvailable: false,
  sort: 'recent',
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Busca por título, subtítulo, autoria e ISBN. */
export function searchWorks(works: Work[], term: string): Work[] {
  const q = normalize(term.trim())
  if (!q) return works
  return works.filter((w) => {
    const haystack = normalize(
      `${w.title} ${w.subtitle} ${w.authors.join(' ')} ${w.isbn} ${w.publisher}`
    )
    return haystack.includes(q) || w.isbn.replace(/-/g, '').includes(q.replace(/-/g, ''))
  })
}

export function filterWorks(
  works: Work[],
  copies: Copy[],
  loans: Loan[],
  filters: CatalogFilters
): Work[] {
  let list = searchWorks(works, filters.term)

  if (filters.subjectId) list = list.filter((w) => w.subjectIds.includes(filters.subjectId!))
  if (filters.language) list = list.filter((w) => w.language === filters.language)
  if (filters.year) {
    const [min, max] = filters.year.split('-').map(Number)
    list = list.filter((w) => w.year >= min && w.year <= (max || min))
  }
  if (filters.onlyAvailable) list = list.filter((w) => isAvailable(copies, loans, w.id))

  return sortWorks(list, loans, copies, filters.sort)
}

export function sortWorks(works: Work[], loans: Loan[], copies: Copy[], sort: CatalogSort): Work[] {
  const list = [...works]
  switch (sort) {
    case 'title':
      return list.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
    case 'author':
      return list.sort((a, b) => a.authors[0].localeCompare(b.authors[0], 'pt-BR'))
    case 'year':
      return list.sort((a, b) => b.year - a.year)
    case 'popular': {
      const counts = loanCountByWork(loans, copies)
      return list.sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
    }
    default:
      return list.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  }
}

/** Quantos empréstimos cada obra já teve (soma dos seus exemplares). */
export function loanCountByWork(loans: Loan[], copies: Copy[]): Map<number, number> {
  const workOfCopy = new Map(copies.map((c) => [c.id, c.workId]))
  const out = new Map<number, number>()
  for (const loan of loans) {
    const workId = workOfCopy.get(loan.copyId)
    if (workId === undefined) continue
    out.set(workId, (out.get(workId) ?? 0) + 1)
  }
  return out
}

/** Obras mais emprestadas, com a contagem. */
export function mostBorrowed(
  works: Work[],
  loans: Loan[],
  copies: Copy[],
  limit = 5
): { work: Work; count: number }[] {
  const counts = loanCountByWork(loans, copies)
  return works
    .map((work) => ({ work, count: counts.get(work.id) ?? 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

/** Novidades do acervo. */
export function newArrivals(works: Work[], limit = 8): Work[] {
  return [...works].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, limit)
}

/** Obras do mesmo assunto, fora a própria. */
export function relatedWorks(works: Work[], work: Work, limit = 4): Work[] {
  return works
    .filter((w) => w.id !== work.id && w.subjectIds.some((s) => work.subjectIds.includes(s)))
    .slice(0, limit)
}

export function worksOfSubject(works: Work[], subjectId: number): Work[] {
  return works.filter((w) => w.subjectIds.includes(subjectId))
}

// =========================================================================
// Painel e relatórios
// =========================================================================

export function loansOnDay(loans: Loan[], dayMs: number): number {
  const start = startOfDay(dayMs)
  return loans.filter((l) => startOfDay(new Date(l.lentAt).getTime()) === start).length
}

export function returnsOnDay(loans: Loan[], dayMs: number): number {
  const start = startOfDay(dayMs)
  return loans.filter((l) => l.returnedAt !== null && startOfDay(new Date(l.returnedAt).getTime()) === start).length
}

/** Empréstimos e devoluções por dia nos últimos `days` dias. */
export function circulationByDay(loans: Loan[], days: number, now: number): SeriesPoint[] {
  const out: SeriesPoint[] = []
  const today = startOfDay(now)
  const lent = new Map<number, number>()
  const back = new Map<number, number>()

  for (const loan of loans) {
    const l = startOfDay(new Date(loan.lentAt).getTime())
    lent.set(l, (lent.get(l) ?? 0) + 1)
    if (loan.returnedAt) {
      const r = startOfDay(new Date(loan.returnedAt).getTime())
      back.set(r, (back.get(r) ?? 0) + 1)
    }
  }

  for (let i = days - 1; i >= 0; i--) {
    const day = today - i * DAY_MS
    out.push({
      date: new Date(day).toISOString(),
      loans: lent.get(day) ?? 0,
      returns: back.get(day) ?? 0,
    })
  }
  return out
}

/** Circulação agregada por mês nos últimos `months` meses. */
export function circulationByMonth(loans: Loan[], months: number, now: number): { label: string; loans: number }[] {
  const out: { label: string; loans: number }[] = []
  const ref = new Date(now)

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1)
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
    const from = d.getTime()
    out.push({
      label: d.toISOString(),
      loans: loans.filter((l) => {
        const t = new Date(l.lentAt).getTime()
        return t >= from && t < next
      }).length,
    })
  }
  return out
}

/** Empréstimos por assunto — a obra com dois assuntos conta nos dois. */
export function circulationBySubject(
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  subjects: Subject[]
): { subject: Subject; count: number }[] {
  const counts = loanCountByWork(loans, copies)
  return subjects
    .map((subject) => ({
      subject,
      count: works
        .filter((w) => w.subjectIds.includes(subject.id))
        .reduce((sum, w) => sum + (counts.get(w.id) ?? 0), 0),
    }))
    .sort((a, b) => b.count - a.count)
}

/** Empréstimos por perfil de leitor. */
export function circulationByProfile(loans: Loan[], readers: Reader[]): Record<ReaderProfile, number> {
  const profileOf = new Map(readers.map((r) => [r.id, r.profile]))
  const out: Record<ReaderProfile, number> = { aluno: 0, professor: 0, comunidade: 0 }
  for (const loan of loans) {
    const p = profileOf.get(loan.readerId)
    if (p) out[p] += 1
  }
  return out
}

/** Atraso médio, em dias, entre os empréstimos que atrasaram. */
export function averageDelay(loans: Loan[], now: number): number {
  const late = loans.map((l) => lateDaysOf(l, now)).filter((d) => d > 0)
  if (!late.length) return 0
  return Math.round((late.reduce((a, b) => a + b, 0) / late.length) * 10) / 10
}

/** Obras sem empréstimo há mais de `days` dias — o acervo parado. */
export function idleWorks(
  works: Work[],
  loans: Loan[],
  copies: Copy[],
  days: number,
  now: number,
  limit = 8
): { work: Work; lastLoanAt: string | null; idleDays: number }[] {
  const workOfCopy = new Map(copies.map((c) => [c.id, c.workId]))
  const last = new Map<number, string>()

  for (const loan of loans) {
    const workId = workOfCopy.get(loan.copyId)
    if (workId === undefined) continue
    const current = last.get(workId)
    if (!current || loan.lentAt > current) last.set(workId, loan.lentAt)
  }

  return works
    .map((work) => {
      const lastLoanAt = last.get(work.id) ?? null
      const from = lastLoanAt ? new Date(lastLoanAt).getTime() : new Date(work.addedAt).getTime()
      return { work, lastLoanAt, idleDays: daysBetween(from, now) }
    })
    .filter((row) => row.idleDays >= days)
    .sort((a, b) => b.idleDays - a.idleDays)
    .slice(0, limit)
}

export interface DashboardKpis {
  loansToday: number
  returnsToday: number
  overdue: number
  openFines: number
  activeLoans: number
  readyHolds: number
}

export function dashboardKpis(
  loans: Loan[],
  copies: Copy[],
  works: Work[],
  readers: Reader[],
  fines: Fine[],
  holds: Hold[],
  rules: Rules,
  now: number
): DashboardKpis {
  return {
    loansToday: loansOnDay(loans, now),
    returnsToday: returnsOnDay(loans, now),
    overdue: overdueLoans(loans, now).length,
    openFines: openFineTotal(fines, loans, copies, works, readers, rules, now),
    activeLoans: activeLoans(loans).length,
    readyHolds: holds.filter((h) => h.status === 'disponivel').length,
  }
}

/** Taxa de uso do acervo: exemplares fora / exemplares que circulam (0..1). */
export function collectionUsage(copies: Copy[], loans: Loan[]): number {
  const circulating = copies.filter((c) => c.state !== 'manutencao' && c.state !== 'extraviado')
  if (!circulating.length) return 0
  const out = activeLoans(loans).length
  return Math.min(1, out / circulating.length)
}
