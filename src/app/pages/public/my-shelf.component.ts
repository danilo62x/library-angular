import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_READER_ID, lbImage } from '@app/core/data/mock';
import {
  canRenew,
  copyById,
  fineFor,
  holdDaysLeft,
  holdsOfReader,
  loansOfReader,
  positionOf,
  readerById,
  readerDebt,
  workById,
} from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Copy, Fine, FineBreakdown, Hold, Loan, Work } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { LoanRowComponent } from '@app/components/lb/loan-row.component';
import { StatusPillComponent } from '@app/components/lb/status-pill.component';
import { FineMemoComponent } from '@app/components/lb/fine-memo.component';

interface ActiveRow {
  loan: Loan;
  copy: Copy;
  work: Work;
  /** Motivo da recusa quando a renovação não passa — a linha explica por quê. */
  refusal: 'fila' | 'limite' | null;
  waiting: number;
  used: number | undefined;
  max: number | undefined;
  canRenew: boolean;
}

interface HoldRow {
  hold: Hold;
  work: Work;
  cover: string;
  position: number;
  left: number;
  readyUntil: string;
}

interface FineRow {
  fine: Fine;
  breakdown: FineBreakdown;
  loan: Loan;
  work?: Work;
  dueAt: string;
}

@Component({
  selector: 'app-my-shelf-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    LoanRowComponent,
    StatusPillComponent,
    FineMemoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-8">
        <h1 class="text-2xl font-bold text-heading sm:text-title-sm">{{ t('shelf.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('shelf.subtitle') }}</p>

        @if (me(); as me) {
          <div class="surface-card mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border p-4">
            <lb-status-pill kind="profile" [value]="me.profile" />
            <p class="text-sm text-body">
              {{
                t('shelf.profileRule', {
                  profile: t('profile.' + me.profile),
                  days: term().days,
                  items: term().maxItems,
                  renewals: term().maxRenewals,
                })
              }}
            </p>
          </div>
        }
      </header>

      <div class="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div class="min-w-0 space-y-10">
          <!-- ---- Empréstimos ativos ---- -->
          <section>
            <h2 class="mb-4 flex items-center gap-2 text-base font-semibold text-heading">
              <app-icon name="book" [size]="18" class="text-brand-500" />
              {{ t('shelf.activeLoans') }}
              <span class="text-sm font-normal text-muted">({{ active().length }})</span>
            </h2>

            @if (active().length === 0) {
              <app-empty-state
                icon="book"
                [title]="t('shelf.activeEmpty')"
                [description]="t('shelf.activeEmptyDesc')"
              >
                <a
                  routerLink="/acervo"
                  class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('nav.catalog') }}
                </a>
              </app-empty-state>
            } @else {
              <div class="space-y-3">
                @for (row of active(); track row.loan.id) {
                  <lb-loan-row [loan]="row.loan" [copy]="row.copy" [work]="row.work" [now]="now()">
                    <div loanExtra class="mt-2">
                      @if (row.refusal === 'fila') {
                        <p class="flex items-center gap-1.5 text-xs text-warning-600 dark:text-warning-500">
                          <app-icon name="alert-circle" [size]="13" />
                          {{
                            t(pl('circulation.renewRefusedQueue', row.waiting), { count: row.waiting })
                          }}
                        </p>
                      } @else if (row.refusal === 'limite') {
                        <p class="text-xs text-muted">
                          {{ t('circulation.renewRefusedLimit', { used: row.used, max: row.max }) }}
                        </p>
                      } @else if (row.loan.renewals > 0) {
                        <p class="text-xs text-muted">
                          {{ t(pl('common.renewalsCount', row.loan.renewals), { count: row.loan.renewals }) }}
                        </p>
                      }
                    </div>
                    <button
                      type="button"
                      (click)="handleRenew(row.loan.id)"
                      [disabled]="!row.canRenew"
                      class="flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-gray-800"
                    >
                      <app-icon name="undo" [size]="15" />
                      {{ t('shelf.renew') }}
                    </button>
                  </lb-loan-row>
                }
              </div>
            }
          </section>

          <!-- ---- Reservas ---- -->
          <section>
            <h2 class="mb-4 flex items-center gap-2 text-base font-semibold text-heading">
              <app-icon name="bookmark" [size]="18" class="text-brand-500" />
              {{ t('shelf.myHolds') }}
              <span class="text-sm font-normal text-muted">({{ openHolds().length }})</span>
            </h2>

            @if (openHolds().length === 0) {
              <p class="surface-card rounded-xl border px-4 py-8 text-center text-sm text-muted">
                {{ t('shelf.holdsEmpty') }}
              </p>
            } @else {
              <div class="space-y-3">
                @for (row of openHolds(); track row.hold.id) {
                  <div class="surface-card flex items-center gap-4 rounded-xl border p-4">
                    <img
                      [src]="row.cover"
                      alt=""
                      [attr.width]="40"
                      [attr.height]="60"
                      loading="lazy"
                      class="h-15 w-10 shrink-0 rounded object-cover"
                    />
                    <div class="min-w-0 flex-1">
                      <a
                        [routerLink]="['/obra', row.work.slug]"
                        class="truncate text-sm font-semibold text-heading hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {{ row.work.title }}
                      </a>
                      <p class="mt-0.5 text-xs text-muted">
                        @if (row.hold.status === 'disponivel' && row.hold.expiresAt) {
                          {{ t('shelf.readyUntil', { date: row.readyUntil }) }} ·
                          {{ t(pl('shelf.expiresIn', row.left), { count: row.left }) }}
                        } @else {
                          {{ t(pl('shelf.position', row.position), { count: row.position }) }}
                        }
                      </p>
                    </div>
                    <lb-status-pill kind="hold" [value]="row.hold.status" size="sm" />
                    <button
                      type="button"
                      (click)="cancel(row.hold.id)"
                      class="flex h-9 items-center rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      {{ t('shelf.cancelHold') }}
                    </button>
                  </div>
                }
              </div>
            }
          </section>

          <!-- ---- Histórico ---- -->
          <section>
            <h2 class="mb-4 flex items-center gap-2 text-base font-semibold text-heading">
              <app-icon name="clock" [size]="18" class="text-brand-500" />
              {{ t('shelf.history') }}
            </h2>

            @if (history().length === 0) {
              <p class="surface-card rounded-xl border px-4 py-8 text-center text-sm text-muted">
                {{ t('shelf.historyEmpty') }}
              </p>
            } @else {
              <div class="space-y-3">
                @for (row of history(); track row.loan.id) {
                  <lb-loan-row [loan]="row.loan" [copy]="row.copy" [work]="row.work" [now]="now()" />
                }
              </div>
            }
          </section>
        </div>

        <!-- ---- Multas ---- -->
        <aside class="space-y-4">
          <div class="surface-card rounded-2xl border p-5">
            <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
              <app-icon name="banknote" [size]="18" class="text-error-500" />
              {{ t('shelf.openFines') }}
            </h2>

            <div class="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-gray-50 px-4 py-3 dark:bg-gray-900/50">
              <span class="text-sm text-muted">{{ t('shelf.debt') }}</span>
              <span
                [class]="
                  'text-xl font-bold tabular-nums ' +
                  (debt() > 0 ? 'text-error-600 dark:text-error-500' : 'text-success-600')
                "
              >
                {{ debtLabel() }}
              </span>
            </div>

            @if (myFines().length === 0) {
              <p class="mt-4 text-center text-sm text-muted">{{ t('shelf.finesEmpty') }}</p>
            } @else {
              <div class="mt-4 space-y-4">
                @for (row of myFines(); track row.fine.id) {
                  <div class="rounded-xl border border-themed p-4">
                    <p class="truncate text-sm font-semibold text-heading">{{ row.work?.title ?? '—' }}</p>
                    <p class="mb-3 mt-0.5 text-xs text-muted">{{ t('due.dueAt') }} {{ row.dueAt }}</p>
                    <lb-fine-memo
                      [breakdown]="row.breakdown"
                      [growing]="row.loan.returnedAt === null"
                      [compact]="true"
                    />
                  </div>
                }
              </div>
            }
          </div>

          <a
            routerLink="/como-funciona"
            class="surface-card flex items-center gap-3 rounded-2xl border p-4 transition hover:shadow-theme-md"
          >
            <span
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15"
            >
              <app-icon name="help" [size]="20" />
            </span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-heading">{{ t('how.title') }}</p>
              <p class="truncate text-xs text-muted">{{ t('how.subtitle') }}</p>
            </div>
          </a>
        </aside>
      </div>
    </div>
  `,
})
export class MyShelfPageComponent {
  private store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  protected now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected me = computed(() => readerById(this.store.readers(), VISITOR_READER_ID));
  protected term = computed(() => {
    const me = this.me();
    const rules = this.store.rules();
    return me ? rules.term[me.profile] : rules.term.aluno;
  });

  private myLoans = computed(() => loansOfReader(this.store.loans(), VISITOR_READER_ID));

  protected active = computed(() => {
    const copies = this.store.copies();
    const works = this.store.works();
    const loans = this.store.loans();
    const holds = this.store.holds();
    const readers = this.store.readers();
    const rules = this.store.rules();
    const now = this.now();

    return this.myLoans()
      .filter((l) => l.returnedAt === null)
      .map((loan): ActiveRow | null => {
        const copy = copyById(copies, loan.copyId);
        const work = copy ? workById(works, copy.workId) : undefined;
        if (!copy || !work) return null;
        const check = canRenew(loans, holds, copies, readers, rules, loan.id, now);
        return {
          loan,
          copy,
          work,
          refusal:
            !check.ok && (check.reason === 'fila' || check.reason === 'limite') ? check.reason : null,
          waiting: check.waiting ?? 0,
          used: check.used,
          max: check.max,
          canRenew: check.ok,
        };
      })
      .filter((r): r is ActiveRow => r !== null);
  });

  protected history = computed(() => {
    const copies = this.store.copies();
    const works = this.store.works();
    return this.myLoans()
      .filter((l) => l.returnedAt !== null)
      .slice(0, 8)
      .map((loan) => {
        const copy = copyById(copies, loan.copyId);
        const work = copy ? workById(works, copy.workId) : undefined;
        return copy && work ? { loan, copy, work } : null;
      })
      .filter((r): r is { loan: Loan; copy: Copy; work: Work } => r !== null);
  });

  protected openHolds = computed<HoldRow[]>(() => {
    const holds = this.store.holds();
    const works = this.store.works();
    const lang = this.lang();
    const now = this.now();

    return holdsOfReader(holds, VISITOR_READER_ID)
      .filter((h) => h.status === 'fila' || h.status === 'disponivel')
      .map((hold) => {
        const work = workById(works, hold.workId);
        if (!work) return null;
        return {
          hold,
          work,
          cover: lbImage(work.coverSeed, 80, 120),
          position: positionOf(holds, hold.workId, VISITOR_READER_ID),
          left: holdDaysLeft(hold, now),
          readyUntil: hold.expiresAt ? formatDate(hold.expiresAt, lang) : '',
        } satisfies HoldRow;
      })
      .filter((r): r is HoldRow => r !== null);
  });

  protected myFines = computed<FineRow[]>(() => {
    const loans = this.store.loans();
    const copies = this.store.copies();
    const works = this.store.works();
    const readers = this.store.readers();
    const rules = this.store.rules();
    const lang = this.lang();
    const now = this.now();
    const mine = this.myLoans();

    return this.store
      .fines()
      .filter((f) => f.status === 'aberta' && mine.some((l) => l.id === f.loanId))
      .map((fine) => {
        const loan = mine.find((l) => l.id === fine.loanId)!;
        const copy = copyById(copies, loan.copyId);
        return {
          fine,
          breakdown: fineFor(loans, copies, works, readers, rules, fine.loanId, now),
          loan,
          work: copy ? workById(works, copy.workId) : undefined,
          dueAt: formatDate(loan.dueAt, lang),
        } satisfies FineRow;
      });
  });

  protected debt = computed(() =>
    readerDebt(
      this.store.loans(),
      this.store.copies(),
      this.store.works(),
      this.store.readers(),
      this.store.fines(),
      this.store.rules(),
      VISITOR_READER_ID,
      this.now()
    )
  );

  protected debtLabel = computed(() => formatCurrency(this.debt(), this.lang()));

  constructor() {
    usePageTitle('shelf.title');
  }

  protected handleRenew(loanId: number) {
    const result = this.store.renew(loanId, this.now());
    if (result.ok && result.dueAt) {
      this.ui.notifySuccess(
        this.transloco.translate('shelf.renewed', { date: formatDate(result.dueAt, this.lang()) })
      );
      return;
    }
    if (result.reason === 'fila') {
      const count = result.waiting ?? 0;
      this.ui.notifyError(
        this.transloco.translate(this.pl('circulation.renewRefusedQueue', count), { count })
      );
    } else if (result.reason === 'limite') {
      this.ui.notifyError(
        this.transloco.translate('circulation.renewRefusedLimit', { used: result.used, max: result.max })
      );
    } else {
      this.ui.notifyError(
        this.transloco.translate('circulation.renewRefusedLate', { days: result.lateDays ?? 0 })
      );
    }
  }

  protected cancel(holdId: number) {
    this.store.cancelHold(holdId);
    this.ui.notifySuccess(this.transloco.translate('shelf.cancelDone'));
  }
}
