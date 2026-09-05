/**
 * Domínio da biblioteca.
 *
 * Duas decisões atravessam o arquivo inteiro e explicam por que faltam campos
 * que "deveriam" estar aqui:
 *
 * - **A obra não guarda disponibilidade.** Quem responde "tem exemplar livre?"
 *   é a contagem de `Copy` em `acervo` sem empréstimo ativo (`availableCopies`).
 * - **A multa não guarda valor.** `Fine` só registra o desfecho; o valor sai de
 *   `fineFor(loanId, at)`, que devolve também a memória do cálculo.
 */

/** Situação do objeto físico. */
export type CopyState = 'acervo' | 'emprestado' | 'manutencao' | 'extraviado'

/** Situação derivada do empréstimo (nunca gravada). */
export type LoanStatus = 'ativo' | 'devolvido' | 'atrasado'

export type HoldStatus = 'fila' | 'disponivel' | 'retirada' | 'expirada' | 'cancelada'

export type FineStatus = 'aberta' | 'paga' | 'isenta'

export type ReaderProfile = 'aluno' | 'professor' | 'comunidade'

export interface Subject {
  id: number
  slug: string
  name: string
  icon: string
  color: string
}

/** A ficha bibliográfica — o título, não o objeto. */
export interface Work {
  id: number
  slug: string
  isbn: string
  title: string
  subtitle: string
  authors: string[]
  publisher: string
  year: number
  edition: string
  language: string
  pages: number
  synopsis: string
  subjectIds: number[]
  coverSeed: string
  /** Teto da multa e base da baixa por extravio. */
  replacementValue: number
  addedAt: string
}

/** O objeto físico na estante. */
export interface Copy {
  id: number
  workId: number
  /** Número de tombo — a identidade do exemplar no balcão. */
  tombo: string
  state: CopyState
  shelf: string
  acquiredAt: string
  note?: string
}

export interface Reader {
  id: number
  name: string
  email: string
  avatar: string
  document: string
  profile: ReaderProfile
  registration: string
  joinedAt: string
  active: boolean
}

export interface Loan {
  id: number
  copyId: number
  readerId: number
  lentAt: string
  /** Já vem do perfil do leitor (`dueDateFor`), pulando domingo. */
  dueAt: string
  returnedAt: string | null
  renewals: number
  lentBy: string
}

export interface Hold {
  id: number
  workId: number
  readerId: number
  createdAt: string
  status: HoldStatus
  /** Preenchido quando a reserva vira "disponível". */
  readyAt: string | null
  expiresAt: string | null
}

/** A multa NÃO é gravada com valor: guarda só o desfecho. */
export interface Fine {
  id: number
  loanId: number
  status: FineStatus
  settledAt: string | null
  waivedReason?: string
}

export interface ProfileTerm {
  days: number
  maxItems: number
  maxRenewals: number
}

export interface Rules {
  term: Record<ReaderProfile, ProfileTerm>
  finePerDay: number
  /** Perfis isentos de multa. */
  fineExempt: ReaderProfile[]
  /** Dias que a reserva "disponível" fica reservada para o leitor. */
  holdValidDays: number
}

/** Unidade física da biblioteca (usada na home). */
export interface Branch {
  id: number
  name: string
  address: string
  phone: string
  weekdays: string
  saturday: string
  coverSeed: string
}

// ---- Retornos derivados -------------------------------------------------

/** Uma linha da memória do cálculo da multa. */
export interface FineStep {
  /** Chave de i18n da linha. */
  key: 'days' | 'perDay' | 'subtotal' | 'cap' | 'capApplied' | 'exempt'
  value: string
}

export interface FineBreakdown {
  loanId: number
  /** Dias corridos de atraso na data consultada. */
  lateDays: number
  perDay: number
  subtotal: number
  /** Valor de reposição da obra — o teto. */
  cap: number
  capApplied: boolean
  exempt: boolean
  amount: number
  steps: FineStep[]
}

export type RenewRefusal = 'fila' | 'limite' | 'atrasado' | 'devolvido'

export interface RenewCheck {
  ok: boolean
  reason?: RenewRefusal
  /** Quantos leitores esperam na fila (motivo `fila`). */
  waiting?: number
  /** Renovações já usadas / permitidas (motivo `limite`). */
  used?: number
  max?: number
  /** Dias de atraso (motivo `atrasado`). */
  lateDays?: number
  /** Novo vencimento se a renovação passar. */
  nextDueAt?: string
}

export interface QueueEntry {
  hold: Hold
  position: number
}

export interface SeriesPoint {
  date: string
  loans: number
  returns: number
}

export interface AvailabilityInfo {
  total: number
  available: number
  onLoan: number
  maintenance: number
  lost: number
}
