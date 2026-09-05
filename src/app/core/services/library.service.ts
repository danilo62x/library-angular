import { Injectable, effect, signal } from '@angular/core';
import { seedData, slugify } from '../data/mock';
import {
  activeLoanOfCopy,
  activeLoansOfReader,
  availableCopies,
  canRenew,
  copyById,
  dueDateFor,
  fineFor,
  loanById,
  promoteHold,
  readerById,
  refreshAllHolds,
  workById,
} from '../data/query';
import type {
  Branch,
  Copy,
  Fine,
  FineBreakdown,
  Hold,
  Loan,
  Reader,
  Rules,
  Subject,
  Work,
} from '../data/types';

const STORAGE_KEY = 'lb-data';

/**
 * A semente nasce com datas relativas a "agora": vencimentos, atrasos e a
 * validade das reservas. Guardada por muito tempo no navegador, a demonstração
 * viraria uma biblioteca inteira em atraso — por isso é refeita depois de um dia.
 */
const SEED_TTL_MS = 24 * 3_600_000;

const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1);

// ---- Resultados das operações de balcão ---------------------------------

export type LendRefusal = 'sem-exemplar' | 'suspenso' | 'limite-itens' | 'exemplar-ocupado' | 'reservado';

export interface LendResult {
  ok: boolean;
  reason?: LendRefusal;
  loan?: Loan;
  /** Qual regra de prazo foi aplicada — a tela mostra isso, não só a data. */
  applied?: { profile: Reader['profile']; days: number; dueAt: string; skippedSunday: boolean };
  /** Itens em mãos / limite do perfil (motivo `limite-itens`). */
  inHand?: number;
  maxItems?: number;
  /** Leitor da reserva que segura o exemplar (motivo `reservado`). */
  holderName?: string;
}

export interface ReturnResult {
  ok: boolean;
  loan?: Loan;
  /** Multa calculada na devolução — valor + memória. */
  fine?: FineBreakdown;
  /** Reserva promovida a "disponível para retirada". */
  promoted?: Hold | null;
  /** Reservas que perderam a validade nesta devolução. */
  expired?: Hold[];
}

export interface RenewResult {
  ok: boolean;
  reason?: 'fila' | 'limite' | 'atrasado' | 'devolvido';
  waiting?: number;
  used?: number;
  max?: number;
  lateDays?: number;
  dueAt?: string;
  skippedSunday?: boolean;
}

interface Persisted {
  subjects: Subject[];
  branches: Branch[];
  works: Work[];
  copies: Copy[];
  readers: Reader[];
  loans: Loan[];
  holds: Hold[];
  fines: Fine[];
  rules: Rules;
  seededAt: number;
}

function load(): Persisted {
  const fresh = seedData() as Persisted;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = (parsed.state ?? parsed) as Partial<Persisted>;
      // Semente antiga = biblioteca inteira em atraso: melhor recomeçar.
      if (s.seededAt && Date.now() - s.seededAt <= SEED_TTL_MS) {
        return { ...fresh, ...s } as Persisted;
      }
    }
  } catch {}
  return fresh;
}

/**
 * O balcão de circulação inteiro: acervo, exemplares, leitores, empréstimo,
 * devolução, renovação, fila de reservas e multa. Persistido em `lb-data`.
 *
 * Nada de derivado é guardado aqui: disponibilidade sai da contagem de
 * exemplares, a multa sai de `fineFor` e a posição na fila sai da ordem de
 * `createdAt`. O serviço só guarda fatos.
 */
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private initial = load();

  readonly subjects = signal<Subject[]>(this.initial.subjects);
  readonly branches = signal<Branch[]>(this.initial.branches);
  readonly works = signal<Work[]>(this.initial.works);
  readonly copies = signal<Copy[]>(this.initial.copies);
  readonly readers = signal<Reader[]>(this.initial.readers);
  readonly loans = signal<Loan[]>(this.initial.loans);
  readonly holds = signal<Hold[]>(this.initial.holds);
  readonly fines = signal<Fine[]>(this.initial.fines);
  readonly rules = signal<Rules>(this.initial.rules);
  readonly seededAt = signal(this.initial.seededAt);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            subjects: this.subjects(),
            branches: this.branches(),
            works: this.works(),
            copies: this.copies(),
            readers: this.readers(),
            loans: this.loans(),
            holds: this.holds(),
            fines: this.fines(),
            rules: this.rules(),
            seededAt: this.seededAt(),
          })
        );
      } catch {}
    });
  }

  // ---- Acervo -------------------------------------------------------------

  saveWork(patch: Partial<Work> & { id?: number }): Work {
    const list = this.works();
    if (patch.id) {
      const updated = list.map((w) => (w.id === patch.id ? { ...w, ...patch } : w));
      this.works.set(updated);
      return updated.find((w) => w.id === patch.id)!;
    }
    const id = nextId(list);
    const title = patch.title ?? 'Nova obra';
    const created: Work = {
      id,
      slug: patch.slug || slugify(title) || `obra-${id}`,
      isbn: patch.isbn ?? '',
      title,
      subtitle: patch.subtitle ?? '',
      authors: patch.authors ?? [],
      publisher: patch.publisher ?? '',
      year: patch.year ?? new Date().getFullYear(),
      edition: patch.edition ?? '1ª edição',
      language: patch.language ?? 'pt-BR',
      pages: patch.pages ?? 0,
      synopsis: patch.synopsis ?? '',
      subjectIds: patch.subjectIds ?? [],
      coverSeed: patch.coverSeed || `capa-${slugify(title)}`,
      replacementValue: patch.replacementValue ?? 80,
      addedAt: patch.addedAt ?? new Date().toISOString(),
    };
    this.works.set([...list, created]);
    return created;
  }

  removeWork(id: number) {
    const copyIds = this.copies()
      .filter((c) => c.workId === id)
      .map((c) => c.id);
    const loanIds = this.loans()
      .filter((l) => copyIds.includes(l.copyId))
      .map((l) => l.id);
    this.works.set(this.works().filter((w) => w.id !== id));
    this.copies.set(this.copies().filter((c) => c.workId !== id));
    this.loans.set(this.loans().filter((l) => !copyIds.includes(l.copyId)));
    this.holds.set(this.holds().filter((h) => h.workId !== id));
    this.fines.set(this.fines().filter((f) => !loanIds.includes(f.loanId)));
  }

  saveCopy(patch: Partial<Copy> & { id?: number }): Copy {
    const list = this.copies();
    if (patch.id) {
      const updated = list.map((c) => (c.id === patch.id ? { ...c, ...patch } : c));
      this.copies.set(updated);
      return updated.find((c) => c.id === patch.id)!;
    }
    const id = nextId(list);
    const created: Copy = {
      id,
      workId: patch.workId ?? this.works()[0]?.id ?? 1,
      tombo: patch.tombo || `T-${String(id).padStart(5, '0')}`,
      state: patch.state ?? 'acervo',
      shelf: patch.shelf ?? '',
      acquiredAt: patch.acquiredAt ?? new Date().toISOString(),
      note: patch.note,
    };
    this.copies.set([...list, created]);
    return created;
  }

  removeCopy(id: number) {
    const loanIds = this.loans()
      .filter((l) => l.copyId === id)
      .map((l) => l.id);
    this.copies.set(this.copies().filter((c) => c.id !== id));
    this.loans.set(this.loans().filter((l) => l.copyId !== id));
    this.fines.set(this.fines().filter((f) => !loanIds.includes(f.loanId)));
  }

  /** Baixa/retorno do exemplar: manutenção, extravio ou volta ao acervo. */
  setCopyState(id: number, state: Copy['state'], note?: string) {
    this.copies.set(this.copies().map((c) => (c.id === id ? { ...c, state, note: note ?? c.note } : c)));
  }

  // ---- Leitores -----------------------------------------------------------

  saveReader(patch: Partial<Reader> & { id?: number }): Reader {
    const list = this.readers();
    if (patch.id) {
      const updated = list.map((r) => (r.id === patch.id ? { ...r, ...patch } : r));
      this.readers.set(updated);
      return updated.find((r) => r.id === patch.id)!;
    }
    const id = nextId(list);
    const created: Reader = {
      id,
      name: patch.name ?? 'Novo leitor',
      email: patch.email ?? '',
      avatar: patch.avatar ?? '',
      document: patch.document ?? '',
      profile: patch.profile ?? 'comunidade',
      registration: patch.registration ?? `COM-${String(10000 + id)}`,
      joinedAt: patch.joinedAt ?? new Date().toISOString(),
      active: patch.active ?? true,
    };
    this.readers.set([...list, created]);
    return created;
  }

  toggleReaderActive(id: number) {
    this.readers.set(this.readers().map((r) => (r.id === id ? { ...r, active: !r.active } : r)));
  }

  // ---- Circulação ---------------------------------------------------------

  /**
   * Empréstimo: o prazo vem do perfil do leitor, e o resultado carrega qual
   * regra foi aplicada. Um exemplar separado para uma reserva só sai para o
   * leitor daquela reserva.
   */
  lend(copyId: number, readerId: number, at: number, lentBy = 'Balcão'): LendResult {
    const copies = this.copies();
    const readers = this.readers();
    const loans = this.loans();
    const holds = this.holds();

    const copy = copyById(copies, copyId);
    const reader = readerById(readers, readerId);
    if (!copy || !reader) return { ok: false, reason: 'sem-exemplar' };

    if (!reader.active) return { ok: false, reason: 'suspenso' };
    if (copy.state === 'manutencao' || copy.state === 'extraviado') {
      return { ok: false, reason: 'sem-exemplar' };
    }
    if (activeLoanOfCopy(loans, copyId)) return { ok: false, reason: 'exemplar-ocupado' };

    // Exemplar separado no balcão pertence a quem está com a reserva.
    const ready = holds.find((h) => h.workId === copy.workId && h.status === 'disponivel');
    if (ready && ready.readerId !== readerId) {
      const holder = readerById(readers, ready.readerId);
      return { ok: false, reason: 'reservado', holderName: holder?.name ?? '' };
    }

    const rules = this.rules();
    const term = rules.term[reader.profile];
    const inHand = activeLoansOfReader(loans, readerId).length;
    if (inHand >= term.maxItems) {
      return { ok: false, reason: 'limite-itens', inHand, maxItems: term.maxItems };
    }

    const applied = dueDateFor(reader.profile, at, rules);
    const loan: Loan = {
      id: nextId(loans),
      copyId,
      readerId,
      lentAt: new Date(at).toISOString(),
      dueAt: applied.dueAt,
      returnedAt: null,
      renewals: 0,
      lentBy,
    };

    // A reserva do próprio leitor é dada por cumprida.
    const nextHolds =
      ready && ready.readerId === readerId
        ? holds.map((h) => (h.id === ready.id ? { ...h, status: 'retirada' as const } : h))
        : holds;

    this.loans.set([...loans, loan]);
    this.copies.set(copies.map((c) => (c.id === copyId ? { ...c, state: 'emprestado' } : c)));
    this.holds.set(nextHolds);

    return {
      ok: true,
      loan,
      applied: {
        profile: reader.profile,
        days: applied.days,
        dueAt: applied.dueAt,
        skippedSunday: applied.skippedSunday,
      },
    };
  }

  /**
   * Devolução: calcula a multa na data recebida, devolve o exemplar ao
   * acervo e faz a fila da obra andar — quem não buscou perde a vez, a
   * próxima passa a "disponível para retirada".
   */
  returnCopy(loanId: number, at: number): ReturnResult {
    const loans = this.loans();
    const loan = loanById(loans, loanId);
    if (!loan || loan.returnedAt !== null) return { ok: false };

    const copies = this.copies();
    const copy = copyById(copies, loan.copyId);
    if (!copy) return { ok: false };

    const rules = this.rules();
    const breakdown = fineFor(loans, copies, this.works(), this.readers(), rules, loanId, at);

    const returnedAt = new Date(at).toISOString();
    const nextLoans = loans.map((l) => (l.id === loanId ? { ...l, returnedAt } : l));

    // Só registra multa quando de fato houve atraso.
    const fines = this.fines();
    let nextFines = fines;
    if (breakdown.lateDays > 0 && !fines.some((f) => f.loanId === loanId)) {
      nextFines = [
        ...fines,
        breakdown.exempt
          ? {
              id: nextId(fines),
              loanId,
              status: 'isenta' as const,
              settledAt: returnedAt,
              waivedReason: 'Perfil isento de multa pelo regulamento',
            }
          : { id: nextId(fines), loanId, status: 'aberta' as const, settledAt: null },
      ];
    }

    const promotion = promoteHold(this.holds(), copy.workId, at, rules);

    this.loans.set(nextLoans);
    this.fines.set(nextFines);
    this.holds.set(promotion.holds);
    this.copies.set(copies.map((c) => (c.id === copy.id ? { ...c, state: 'acervo' } : c)));

    return {
      ok: true,
      loan: { ...loan, returnedAt },
      fine: breakdown,
      promoted: promotion.promoted,
      expired: promotion.expired,
    };
  }

  /** Renovação: recusa com fila, limite ou atraso — e diz por quê. */
  renew(loanId: number, at: number): RenewResult {
    const loans = this.loans();
    const rules = this.rules();
    const check = canRenew(loans, this.holds(), this.copies(), this.readers(), rules, loanId, at);
    if (!check.ok) {
      return {
        ok: false,
        reason: check.reason,
        waiting: check.waiting,
        used: check.used,
        max: check.max,
        lateDays: check.lateDays,
      };
    }

    const loan = loanById(loans, loanId)!;
    const reader = readerById(this.readers(), loan.readerId)!;
    // Conta a partir do vencimento atual: renovar não encurta o prazo.
    const applied = dueDateFor(reader.profile, new Date(loan.dueAt).getTime(), rules);

    this.loans.set(
      loans.map((l) => (l.id === loanId ? { ...l, dueAt: applied.dueAt, renewals: l.renewals + 1 } : l))
    );

    return {
      ok: true,
      used: loan.renewals + 1,
      max: applied.maxRenewals,
      dueAt: applied.dueAt,
      skippedSunday: applied.skippedSunday,
    };
  }

  // ---- Reservas -----------------------------------------------------------

  createHold(workId: number, readerId: number, at: number): Hold | null {
    const work = workById(this.works(), workId);
    if (!work) return null;
    const holds = this.holds();
    // Já está na fila desta obra.
    if (
      holds.some(
        (h) =>
          h.workId === workId &&
          h.readerId === readerId &&
          (h.status === 'fila' || h.status === 'disponivel')
      )
    ) {
      return null;
    }

    const rules = this.rules();
    const free = availableCopies(this.copies(), this.loans(), workId).length > 0;
    const noQueue = !holds.some(
      (h) => h.workId === workId && (h.status === 'fila' || h.status === 'disponivel')
    );
    // Há exemplar livre e ninguém na frente: a reserva já nasce separada.
    const ready = free && noQueue;

    const hold: Hold = {
      id: nextId(holds),
      workId,
      readerId,
      createdAt: new Date(at).toISOString(),
      status: ready ? 'disponivel' : 'fila',
      readyAt: ready ? new Date(at).toISOString() : null,
      expiresAt: ready ? new Date(at + rules.holdValidDays * 86_400_000).toISOString() : null,
    };

    this.holds.set([...holds, hold]);
    return hold;
  }

  cancelHold(holdId: number) {
    this.holds.set(this.holds().map((h) => (h.id === holdId ? { ...h, status: 'cancelada' } : h)));
  }

  /** Marca a reserva separada como retirada (o leitor buscou). */
  pickUpHold(holdId: number, at: number) {
    const holds = this.holds();
    const hold = holds.find((h) => h.id === holdId);
    if (!hold) return;
    const next = holds.map((h) => (h.id === holdId ? { ...h, status: 'retirada' as const } : h));
    // Com o balcão livre, a fila daquela obra pode andar.
    this.holds.set(promoteHold(next, hold.workId, at, this.rules()).holds);
  }

  /** Expira as vencidas e promove a próxima em toda a biblioteca. */
  refreshHolds(at: number) {
    const result = refreshAllHolds(this.holds(), at, this.rules());
    if (!result.promoted && !result.expired.length) return;
    this.holds.set(result.holds);
  }

  // ---- Multas -------------------------------------------------------------

  settleFine(fineId: number, status: Fine['status'], at: number, reason?: string) {
    this.fines.set(
      this.fines().map((f) =>
        f.id === fineId
          ? {
              ...f,
              status,
              settledAt: status === 'aberta' ? null : new Date(at).toISOString(),
              waivedReason: status === 'isenta' ? (reason ?? f.waivedReason) : undefined,
            }
          : f
      )
    );
  }

  updateRules(patch: Partial<Rules>) {
    this.rules.set({ ...this.rules(), ...patch });
  }

  reset() {
    const fresh = seedData() as Persisted;
    this.subjects.set(fresh.subjects);
    this.branches.set(fresh.branches);
    this.works.set(fresh.works);
    this.copies.set(fresh.copies);
    this.readers.set(fresh.readers);
    this.loans.set(fresh.loans);
    this.holds.set(fresh.holds);
    this.fines.set(fresh.fines);
    this.rules.set(fresh.rules);
    this.seededAt.set(fresh.seededAt);
  }
}
