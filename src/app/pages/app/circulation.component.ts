import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import {
  activeLoanOfCopy,
  activeLoans,
  activeLoansOfReader,
  canRenew,
  copyById,
  dueDateFor,
  fineFor,
  readerById,
  waitingCount,
  workById,
} from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Copy, FineBreakdown, Loan, Reader } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { CirculationScannerComponent } from '@app/components/lb/circulation-scanner.component';
import { ReaderPickerComponent } from '@app/components/lb/reader-picker.component';
import { StatusPillComponent } from '@app/components/lb/status-pill.component';
import { DueBadgeComponent } from '@app/components/lb/due-badge.component';
import { FineMemoComponent } from '@app/components/lb/fine-memo.component';
import { CopyRowComponent } from '@app/components/lb/copy-row.component';

const NOTICE_TONE: Record<string, string> = {
  success:
    'border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500',
  error:
    'border-error-200 bg-error-50 text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-500',
  warning:
    'border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-500',
  info: 'border-blue-light-200 bg-blue-light-50 text-blue-light-700 dark:border-blue-light-500/30 dark:bg-blue-light-500/10 dark:text-blue-light-500',
};

/** Caixa de aviso reaproveitada pelas três abas. */
@Component({
  selector: 'lb-notice',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'rounded-xl border p-4 ' + toneClass()">
      <p class="flex items-center gap-2 text-sm font-semibold">
        <app-icon [name]="icon()" [size]="17" />
        {{ title() }}
      </p>
      @if (hasBody()) {
        <div class="mt-2 text-sm"><ng-content /></div>
      }
    </div>
  `,
})
export class NoticeComponent {
  readonly tone = input<'success' | 'error' | 'warning' | 'info'>('info');
  readonly icon = input('info');
  readonly title = input('');
  /** Só reserva espaço para o corpo quando há de fato algo projetado. */
  readonly hasBody = input(false);
  protected toneClass = computed(() => NOTICE_TONE[this.tone()]);
}

interface LendOutcome {
  ok: boolean;
  message: string;
  sunday?: boolean;
}

interface ReturnOutcome {
  fine: FineBreakdown;
  promotedName: string | null;
  expired: number;
  title: string;
}

interface RenewRow {
  loan: Loan;
  copy: Copy;
  title: string;
  holderName: string;
  holderAvatar: string;
  tombo: string;
  waiting: number;
}

@Component({
  selector: 'app-circulation-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    AvatarComponent,
    EmptyStateComponent,
    CirculationScannerComponent,
    ReaderPickerComponent,
    StatusPillComponent,
    DueBadgeComponent,
    FineMemoComponent,
    CopyRowComponent,
    NoticeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('circulation.title')"
        [subtitle]="t('circulation.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('circulation.title') }]"
      />

      <div class="surface-card rounded-2xl border p-5">
        <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="changeTab($event)">
          @switch (tab()) {
            <!-- ============ Emprestar ============ -->
            @case (0) {
              <div class="grid gap-6 lg:grid-cols-2">
                <div class="space-y-5">
                  <div>
                    <p class="mb-2 text-sm font-semibold text-heading">{{ t('circulation.pickReader') }}</p>
                    <lb-reader-picker
                      [readers]="store.readers()"
                      [loans]="store.loans()"
                      [rules]="store.rules()"
                      [value]="reader()"
                      (changed)="pickReader($event)"
                    />
                  </div>

                  <div>
                    <p class="mb-2 text-sm font-semibold text-heading">{{ t('circulation.pickCopy') }}</p>
                    <lb-circulation-scanner
                      [copies]="store.copies()"
                      [suggestFrom]="freeCopies()"
                      (read)="pickLendCopy($event)"
                    />
                  </div>

                  @if (lendCopy(); as copy) {
                    <div>
                      <p class="mb-2 text-xs uppercase tracking-wide text-muted">
                        {{ t('circulation.selectedCopy') }}
                      </p>
                      <lb-copy-row [copy]="copy" [loans]="store.loans()" [readers]="store.readers()" />
                      <p class="mt-2 text-sm text-muted">{{ lendCopyTitle() }}</p>
                    </div>
                  }

                  <button
                    type="button"
                    (click)="confirmLend()"
                    [disabled]="!reader() || !lendCopy()"
                    class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <app-icon name="check" [size]="17" />
                    {{ t('circulation.confirmLend') }}
                  </button>
                </div>

                <div class="space-y-4">
                  <!-- A regra de prazo aparece ANTES de confirmar: o balcão vê qual perfil
                       mandou no vencimento, não só a data resultante. -->
                  @if (reader(); as reader) {
                    @if (preview(); as preview) {
                      <div class="surface-card rounded-xl border p-5">
                        <p class="flex items-center gap-2 text-sm font-semibold text-heading">
                          <app-icon name="calendar" [size]="16" class="text-brand-500" />
                          {{ t('circulation.ruleApplied') }}
                        </p>
                        <p class="mt-2 text-sm text-body">
                          {{
                            t('circulation.ruleAppliedDesc', {
                              profile: t('profile.' + reader.profile),
                              days: preview.days,
                              date: previewDate(),
                            })
                          }}
                        </p>
                        @if (preview.skippedSunday) {
                          <p
                            class="mt-2 flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-500"
                          >
                            <app-icon name="info" [size]="14" class="mt-0.5" />
                            {{ t('circulation.ruleSunday') }}
                          </p>
                        }
                        <div class="mt-4 flex flex-wrap items-center gap-3 border-t border-themed pt-3 text-sm">
                          <lb-status-pill kind="profile" [value]="reader.profile" size="sm" />
                          <span class="text-muted">
                            {{ t('circulation.inHand', { items: inHand(), max: preview.maxItems }) }}
                          </span>
                        </div>
                      </div>
                    }
                  }

                  @if (lendResult(); as result) {
                    <lb-notice
                      [tone]="result.ok ? 'success' : 'error'"
                      [icon]="result.ok ? 'check-circle' : 'alert-circle'"
                      [title]="result.message"
                      [hasBody]="!!(result.ok && result.sunday)"
                    >
                      @if (result.ok && result.sunday) {
                        <p>{{ t('circulation.ruleSunday') }}</p>
                      }
                    </lb-notice>
                  }
                </div>
              </div>
            }

            <!-- ============ Devolver ============ -->
            @case (1) {
              <div class="grid gap-6 lg:grid-cols-2">
                <div class="space-y-5">
                  <div>
                    <p class="mb-1 text-sm font-semibold text-heading">{{ t('circulation.returnTitle') }}</p>
                    <p class="mb-3 text-sm text-muted">{{ t('circulation.returnDesc') }}</p>
                    <lb-circulation-scanner
                      [copies]="store.copies()"
                      [suggestFrom]="outCopies()"
                      (read)="pickReturn($event)"
                    />
                  </div>

                  @if (returnError()) {
                    <lb-notice tone="error" icon="alert-circle" [title]="returnError()" />
                  }

                  @if (returnLoan(); as sel) {
                    <div class="surface-card rounded-xl border p-5">
                      <p class="text-sm font-semibold text-heading">{{ returnWorkTitle() }}</p>
                      <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        <span class="font-mono">{{ sel.copy.tombo }}</span>
                        <span>·</span>
                        <span>{{ returnHolderName() }}</span>
                      </p>
                      <div class="mt-3 flex flex-wrap items-center gap-3">
                        <lb-due-badge [loan]="sel.loan" [now]="now()" size="sm" />
                        <span class="text-xs text-muted">{{ t('due.dueAt') }} {{ returnDueAt() }}</span>
                      </div>

                      @if (returnPreview(); as preview) {
                        @if (preview.lateDays > 0) {
                          <div class="mt-4">
                            <lb-fine-memo [breakdown]="preview" [growing]="true" [compact]="true" />
                          </div>
                        }
                      }

                      <button
                        type="button"
                        (click)="confirmReturn()"
                        class="focus-ring mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600"
                      >
                        <app-icon name="undo" [size]="17" />
                        {{ t('circulation.returnConfirm') }}
                      </button>
                    </div>
                  }
                </div>

                <div class="space-y-4">
                  @if (returnDone(); as done) {
                    <lb-notice
                      tone="success"
                      icon="check-circle"
                      [title]="t('circulation.returnDone')"
                      [hasBody]="true"
                    >
                      <p>{{ done.title }}</p>
                    </lb-notice>

                    @if (done.fine.lateDays > 0) {
                      <div>
                        <lb-fine-memo [breakdown]="done.fine" />
                        <p class="mt-2 text-sm text-error-600 dark:text-error-500">
                          {{ t('circulation.returnFine', { amount: money(done.fine.amount) }) }}
                        </p>
                      </div>
                    } @else {
                      <lb-notice tone="info" icon="check" [title]="t('circulation.returnNoFine')" />
                    }

                    <!-- A devolução move a fila: quem estava esperando é chamado, quem
                         perdeu o prazo cede a vez. -->
                    @if (done.promotedName) {
                      <lb-notice
                        tone="success"
                        icon="bookmark"
                        [title]="t('circulation.returnPromoted', { name: done.promotedName })"
                      />
                    }
                    @if (done.expired > 0) {
                      <lb-notice
                        tone="warning"
                        icon="clock"
                        [title]="t(pl('circulation.returnExpired', done.expired), { count: done.expired })"
                      />
                    }
                  }
                </div>
              </div>
            }

            <!-- ============ Renovar ============ -->
            @default {
              <div class="grid gap-6 lg:grid-cols-2">
                <div>
                  <p class="mb-1 text-sm font-semibold text-heading">{{ t('circulation.renewTitle') }}</p>
                  <p class="mb-3 text-sm text-muted">{{ t('circulation.renewDesc') }}</p>

                  @if (openLoans().length === 0) {
                    <app-empty-state icon="book" [title]="t('circulation.noActiveLoans')" />
                  } @else {
                    <ul class="max-h-125 divide-y divide-themed overflow-y-auto rounded-xl border border-themed">
                      @for (row of openLoans(); track row.loan.id) {
                        <li>
                          <button
                            type="button"
                            (click)="pickRenew(row.loan.id)"
                            [class]="
                              'flex w-full items-center gap-3 px-4 py-3 text-left transition ' +
                              (renewLoanId() === row.loan.id
                                ? 'bg-brand-25 dark:bg-brand-500/10'
                                : 'hover:bg-gray-50 dark:hover:bg-gray-800')
                            "
                          >
                            <app-avatar [src]="row.holderAvatar" [name]="row.holderName" size="sm" />
                            <div class="min-w-0 flex-1">
                              <p class="truncate text-sm font-medium text-heading">{{ row.title }}</p>
                              <p class="truncate text-xs text-muted">
                                {{ row.holderName }} · <span class="font-mono">{{ row.tombo }}</span>
                              </p>
                            </div>
                            @if (row.waiting > 0) {
                              <span
                                class="shrink-0 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
                              >
                                {{ t(pl('work.waiting', row.waiting), { count: row.waiting }) }}
                              </span>
                            }
                            <lb-due-badge [loan]="row.loan" [now]="now()" size="sm" />
                          </button>
                        </li>
                      }
                    </ul>
                  }
                </div>

                <div class="space-y-4">
                  @if (renewCheck(); as check) {
                    @if (renewSelection(); as sel) {
                      <div class="surface-card rounded-xl border p-5">
                        <p class="text-sm font-semibold text-heading">{{ sel.title }}</p>
                        <p class="mt-0.5 text-xs text-muted">
                          {{ t('circulation.loanOf', { name: sel.holderName }) }}
                        </p>

                        <div class="mt-4">
                          @if (check.ok) {
                            <lb-notice
                              tone="success"
                              icon="check-circle"
                              [title]="t('circulation.renewAllowed', { used: check.used, max: check.max })"
                              [hasBody]="true"
                            >
                              <p>{{ t('due.dueAt') }}: {{ nextDueAt() }}</p>
                            </lb-notice>
                          } @else {
                            <lb-notice
                              tone="error"
                              icon="alert-circle"
                              [title]="t('circulation.renewRefused')"
                              [hasBody]="true"
                            >
                              <p>{{ refusalText() }}</p>
                            </lb-notice>
                          }
                        </div>

                        <button
                          type="button"
                          (click)="confirmRenew()"
                          [disabled]="!check.ok"
                          class="focus-ring mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <app-icon name="undo" [size]="17" />
                          {{ t('circulation.renewConfirm') }}
                        </button>
                      </div>
                    }
                  }

                  @if (renewResult(); as result) {
                    <lb-notice
                      [tone]="result.ok ? 'success' : 'error'"
                      [icon]="result.ok ? 'check-circle' : 'alert-circle'"
                      [title]="result.message"
                    />
                  }
                </div>
              </div>
            }
          }
        </app-tabs>
      </div>

      <!-- A contagem sai da mesma derivação que a ficha pública usa. -->
      <p class="mt-4 text-xs text-muted">
        {{ t(pl('common.availableCount', freeCopies().length), { count: freeCopies().length }) }} ·
        {{ t('availability.derived') }}
      </p>
    </div>
  `,
})
export class CirculationPageComponent {
  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  // Um "agora" por render, compartilhado por prazo, multa e fila.
  protected now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected tab = signal(0);

  // ---- Emprestar ---------------------------------------------------------
  protected reader = signal<Reader | null>(null);
  protected lendCopy = signal<Copy | null>(null);
  protected lendResult = signal<LendOutcome | null>(null);

  protected freeCopies = computed(() => {
    const busy = new Set(activeLoans(this.store.loans()).map((l) => l.copyId));
    return this.store.copies().filter((c) => c.state === 'acervo' && !busy.has(c.id));
  });

  // Prévia da regra de prazo, antes de confirmar: é o que a tela mostra.
  protected preview = computed(() => {
    const reader = this.reader();
    return reader ? dueDateFor(reader.profile, this.now(), this.store.rules()) : null;
  });

  protected previewDate = computed(() => {
    const preview = this.preview();
    return preview ? formatDate(preview.dueAt, this.lang()) : '';
  });

  protected inHand = computed(() => {
    const reader = this.reader();
    return reader ? activeLoansOfReader(this.store.loans(), reader.id).length : 0;
  });

  protected lendCopyTitle = computed(() => {
    const copy = this.lendCopy();
    return copy ? (workById(this.store.works(), copy.workId)?.title ?? '') : '';
  });

  // ---- Devolver ----------------------------------------------------------
  protected returnLoan = signal<{ loan: Loan; copy: Copy } | null>(null);
  protected returnError = signal('');
  protected returnDone = signal<ReturnOutcome | null>(null);

  protected outCopies = computed(() => {
    const busy = new Set(activeLoans(this.store.loans()).map((l) => l.copyId));
    return this.store.copies().filter((c) => busy.has(c.id));
  });

  protected returnWorkTitle = computed(() => {
    const sel = this.returnLoan();
    return sel ? (workById(this.store.works(), sel.copy.workId)?.title ?? '') : '';
  });

  protected returnHolderName = computed(() => {
    const sel = this.returnLoan();
    return sel ? (readerById(this.store.readers(), sel.loan.readerId)?.name ?? '') : '';
  });

  protected returnDueAt = computed(() => {
    const sel = this.returnLoan();
    return sel ? formatDate(sel.loan.dueAt, this.lang()) : '';
  });

  protected returnPreview = computed(() => {
    const sel = this.returnLoan();
    if (!sel) return null;
    return fineFor(
      this.store.loans(),
      this.store.copies(),
      this.store.works(),
      this.store.readers(),
      this.store.rules(),
      sel.loan.id,
      this.now()
    );
  });

  // ---- Renovar -----------------------------------------------------------
  protected renewLoanId = signal<number | null>(null);
  protected renewResult = signal<{ ok: boolean; message: string } | null>(null);

  protected openLoans = computed<RenewRow[]>(() => {
    const copies = this.store.copies();
    const works = this.store.works();
    const readers = this.store.readers();
    const holds = this.store.holds();

    return activeLoans(this.store.loans())
      .slice()
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .slice(0, 40)
      .map((loan): RenewRow | null => {
        const copy = copyById(copies, loan.copyId);
        const work = copy ? workById(works, copy.workId) : undefined;
        const holder = readerById(readers, loan.readerId);
        if (!copy || !work || !holder) return null;
        return {
          loan,
          copy,
          title: work.title,
          holderName: holder.name,
          holderAvatar: holder.avatar,
          tombo: copy.tombo,
          waiting: waitingCount(holds, work.id),
        };
      })
      .filter((r): r is RenewRow => r !== null);
  });

  protected renewCheck = computed(() => {
    const id = this.renewLoanId();
    if (id === null) return null;
    return canRenew(
      this.store.loans(),
      this.store.holds(),
      this.store.copies(),
      this.store.readers(),
      this.store.rules(),
      id,
      this.now()
    );
  });

  protected renewSelection = computed(() => {
    const id = this.renewLoanId();
    if (id === null) return null;
    return this.openLoans().find((row) => row.loan.id === id) ?? null;
  });

  protected nextDueAt = computed(() => {
    const check = this.renewCheck();
    return check?.nextDueAt ? formatDate(check.nextDueAt, this.lang()) : '';
  });

  protected refusalText = computed(() => {
    const check = this.renewCheck();
    if (!check || check.ok) return '';
    if (check.reason === 'fila') {
      const count = check.waiting ?? 0;
      return this.transloco.translate(this.pl('circulation.renewRefusedQueue', count), { count });
    }
    if (check.reason === 'limite') {
      return this.transloco.translate('circulation.renewRefusedLimit', {
        used: check.used,
        max: check.max,
      });
    }
    return this.transloco.translate('circulation.renewRefusedLate', { days: check.lateDays ?? 0 });
  });

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('circulation.tabLend'), icon: 'book-open' },
    { label: this.transloco.translate('circulation.tabReturn'), icon: 'undo' },
    { label: this.transloco.translate('circulation.tabRenew'), icon: 'refresh-cw' },
  ]);

  constructor() {
    usePageTitle('circulation.title');
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }

  protected changeTab(index: number) {
    this.tab.set(index);
    this.lendResult.set(null);
    this.returnError.set('');
    this.renewResult.set(null);
  }

  protected pickReader(value: Reader | null) {
    this.reader.set(value);
    this.lendResult.set(null);
  }

  protected pickLendCopy(copy: Copy) {
    this.lendCopy.set(copy);
    this.lendResult.set(null);
  }

  protected confirmLend() {
    const reader = this.reader();
    const copy = this.lendCopy();
    if (!reader || !copy) return;

    const result = this.store.lend(copy.id, reader.id, this.now(), 'Balcão');

    if (!result.ok) {
      const message =
        result.reason === 'limite-itens'
          ? this.transloco.translate('circulation.lendRefusedLimit', {
              inHand: result.inHand,
              max: result.maxItems,
            })
          : result.reason === 'suspenso'
            ? this.transloco.translate('circulation.lendRefusedSuspended')
            : result.reason === 'exemplar-ocupado'
              ? this.transloco.translate('circulation.lendRefusedBusy')
              : result.reason === 'reservado'
                ? this.transloco.translate('circulation.lendRefusedHold', { name: result.holderName })
                : this.transloco.translate('circulation.lendRefusedNoCopy');
      this.lendResult.set({ ok: false, message });
      this.ui.notifyError(message);
      return;
    }

    const message = this.transloco.translate('circulation.lendDone', {
      date: formatDate(result.applied!.dueAt, this.lang()),
    });
    this.lendResult.set({ ok: true, message, sunday: result.applied!.skippedSunday });
    this.ui.notifySuccess(message);
    this.lendCopy.set(null);
  }

  protected pickReturn(copy: Copy) {
    this.returnDone.set(null);
    const loan = activeLoanOfCopy(this.store.loans(), copy.id);
    if (!loan) {
      this.returnError.set(this.transloco.translate('circulation.returnNoLoan', { tombo: copy.tombo }));
      this.returnLoan.set(null);
      return;
    }
    this.returnError.set('');
    this.returnLoan.set({ loan, copy });
  }

  protected confirmReturn() {
    const sel = this.returnLoan();
    if (!sel) return;
    const result = this.store.returnCopy(sel.loan.id, this.now());
    if (!result.ok || !result.fine) return;

    const work = workById(this.store.works(), sel.copy.workId);
    const promoted = result.promoted ? readerById(this.store.readers(), result.promoted.readerId) : null;

    this.returnDone.set({
      fine: result.fine,
      promotedName: promoted?.name ?? null,
      expired: result.expired?.length ?? 0,
      title: work?.title ?? '',
    });
    this.returnLoan.set(null);
    this.ui.notifySuccess(this.transloco.translate('circulation.returnDone'));
  }

  protected pickRenew(id: number) {
    this.renewLoanId.set(id);
    this.renewResult.set(null);
  }

  protected confirmRenew() {
    const id = this.renewLoanId();
    if (id === null) return;
    const result = this.store.renew(id, this.now());
    if (result.ok && result.dueAt) {
      const message = this.transloco.translate('circulation.renewDone', {
        date: formatDate(result.dueAt, this.lang()),
      });
      this.renewResult.set({ ok: true, message });
      this.ui.notifySuccess(message);
      return;
    }
    const message =
      result.reason === 'fila'
        ? this.transloco.translate(this.pl('circulation.renewRefusedQueue', result.waiting ?? 0), {
            count: result.waiting ?? 0,
          })
        : result.reason === 'limite'
          ? this.transloco.translate('circulation.renewRefusedLimit', {
              used: result.used,
              max: result.max,
            })
          : this.transloco.translate('circulation.renewRefusedLate', { days: result.lateDays ?? 0 });
    this.renewResult.set({ ok: false, message });
    this.ui.notifyError(message);
  }
}
