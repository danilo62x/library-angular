import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import {
  availabilityOf,
  copiesOfWork,
  loanStatus,
  loansOfWork,
  readerById,
  subjectById,
  workById,
} from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Copy, CopyState, Loan, Subject } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { WorkCoverComponent } from '@app/components/lb/work-cover.component';
import { AvailabilityPillComponent } from '@app/components/lb/availability-pill.component';
import { CopyRowComponent } from '@app/components/lb/copy-row.component';
import { StatusPillComponent } from '@app/components/lb/status-pill.component';

const STATES: CopyState[] = ['acervo', 'manutencao', 'extraviado'];

interface HistoryRow {
  loan: Loan;
  tombo: string;
  readerName: string;
  lentAt: string;
  dueAt: string;
  returnedAt: string;
  status: ReturnType<typeof loanStatus>;
}

@Component({
  selector: 'app-work-admin-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    ModalComponent,
    EmptyStateComponent,
    WorkCoverComponent,
    AvailabilityPillComponent,
    CopyRowComponent,
    StatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (work(); as work) {
        <div>
          <app-page-header
            [title]="work.title"
            [subtitle]="work.authors.join(', ')"
            [crumbs]="[
              { label: t('appNav.dashboard'), href: '/app' },
              { label: t('collection.title'), href: '/app/acervo' },
              { label: work.title },
            ]"
          />

          <div class="surface-card rounded-2xl border p-5">
            <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
              @switch (tab()) {
                <!-- ---- Aba Ficha ---- -->
                @case (0) {
                  <div class="grid gap-6 lg:grid-cols-[220px_1fr]">
                    <div>
                      <lb-work-cover [work]="work" size="md" />
                      <div class="mt-3"><lb-availability-pill [info]="info()" [detailed]="true" /></div>
                      <p class="mt-2 text-xs text-muted">{{ t('availability.derived') }}</p>
                      <a
                        [routerLink]="['/obra', work.slug]"
                        class="mt-4 flex h-10 items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        <app-icon name="external-link" [size]="15" />
                        {{ t('appNav.viewSite') }}
                      </a>
                    </div>

                    <div class="min-w-0">
                      <h2 class="text-lg font-semibold text-heading">{{ work.title }}</h2>
                      <p class="text-sm text-muted">{{ work.subtitle }}</p>
                      <p class="mt-2 text-sm font-medium text-body">{{ work.authors.join(' · ') }}</p>

                      <div class="mt-4 flex flex-wrap gap-2">
                        @for (subject of workSubjects(); track subject.id) {
                          <span
                            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                            [style.backgroundColor]="subject.color + '1f'"
                            [style.color]="subject.color"
                          >
                            <app-icon [name]="subject.icon" [size]="13" />
                            {{ subject.name }}
                          </span>
                        }
                      </div>

                      <dl class="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-themed pt-5 sm:grid-cols-3">
                        @for (fact of facts(); track fact.key) {
                          <div>
                            <dt class="text-xs uppercase tracking-wide text-muted">{{ t(fact.key) }}</dt>
                            <dd class="mt-1 text-sm font-medium text-heading">{{ fact.value }}</dd>
                          </div>
                        }
                      </dl>

                      <div class="mt-6 border-t border-themed pt-5">
                        <p class="text-xs uppercase tracking-wide text-muted">{{ t('work.synopsis') }}</p>
                        <p class="mt-2 text-sm leading-relaxed text-body">{{ work.synopsis }}</p>
                      </div>
                    </div>
                  </div>
                }

                <!-- ---- Aba Exemplares ---- -->
                @case (1) {
                  <div>
                    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div><p class="text-sm text-muted">{{ t('work.copiesDesc') }}</p></div>
                      <button
                        type="button"
                        (click)="addCopy()"
                        class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                      >
                        <app-icon name="plus" [size]="16" />
                        {{ t('workAdmin.addCopy') }}
                      </button>
                    </div>

                    <div class="space-y-2">
                      @for (copy of workCopies(); track copy.id) {
                        <lb-copy-row [copy]="copy" [loans]="store.loans()" [readers]="store.readers()">
                          <div class="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              (click)="askWriteOff(copy)"
                              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                              [title]="t('workAdmin.writeOff')"
                            >
                              <app-icon name="wrench" [size]="16" />
                            </button>
                            <button
                              type="button"
                              (click)="removeCopy(copy.id)"
                              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-error-50 hover:text-error-500 dark:hover:bg-error-500/10"
                              [title]="t('common.remove')"
                            >
                              <app-icon name="trash" [size]="16" />
                            </button>
                          </div>
                        </lb-copy-row>
                      }
                    </div>
                  </div>
                }

                <!-- ---- Aba Histórico ---- -->
                @default {
                  @if (history().length === 0) {
                    <app-empty-state icon="clock" [title]="t('workAdmin.historyEmpty')" />
                  } @else {
                    <div class="overflow-x-auto">
                      <table class="w-full min-w-[720px] text-sm">
                        <thead>
                          <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                            <th class="py-3 pr-4 font-medium">{{ t('common.copy') }}</th>
                            <th class="py-3 pr-4 font-medium">{{ t('workAdmin.colReader') }}</th>
                            <th class="py-3 pr-4 font-medium">{{ t('workAdmin.colLent') }}</th>
                            <th class="py-3 pr-4 font-medium">{{ t('workAdmin.colDue') }}</th>
                            <th class="py-3 pr-4 font-medium">{{ t('workAdmin.colReturned') }}</th>
                            <th class="py-3 pr-4 font-medium">{{ t('common.status') }}</th>
                            <th class="py-3 font-medium">{{ t('workAdmin.colBy') }}</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-themed">
                          @for (row of history(); track row.loan.id) {
                            <tr>
                              <td class="py-3 pr-4 font-mono text-xs text-body">{{ row.tombo }}</td>
                              <td class="py-3 pr-4 text-body">{{ row.readerName }}</td>
                              <td class="py-3 pr-4 text-body">{{ row.lentAt }}</td>
                              <td class="py-3 pr-4 text-body">{{ row.dueAt }}</td>
                              <td class="py-3 pr-4 text-body">{{ row.returnedAt }}</td>
                              <td class="py-3 pr-4">
                                <lb-status-pill kind="loan" [value]="row.status" size="sm" />
                              </td>
                              <td class="py-3 text-xs text-muted">{{ row.loan.lentBy }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                }
              }
            </app-tabs>
          </div>

          <app-modal
            [open]="writeOff() !== null"
            (closed)="writeOff.set(null)"
            [title]="t('workAdmin.writeOffTitle')"
            [subtitle]="writeOff() ? t('workAdmin.writeOffDesc', { tombo: writeOff()!.tombo }) : ''"
          >
            <div class="space-y-4">
              <div class="space-y-2">
                @for (state of states; track state) {
                  <label
                    [class]="
                      'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ' +
                      (nextState() === state ? 'border-brand-500 bg-brand-25 dark:bg-brand-500/10' : 'border-themed')
                    "
                  >
                    <input
                      type="radio"
                      name="state"
                      [checked]="nextState() === state"
                      (change)="nextState.set(state)"
                      class="h-4 w-4 accent-brand-500"
                    />
                    <lb-status-pill kind="copy" [value]="state" size="sm" />
                  </label>
                }
              </div>

              @if (nextState() !== 'acervo') {
                <div class="space-y-1.5">
                  <label for="note" class="block text-sm font-medium text-heading">
                    {{ t('workAdmin.noteLabel') }}
                  </label>
                  <textarea
                    id="note"
                    name="note"
                    rows="2"
                    [ngModel]="note()"
                    (ngModelChange)="note.set($event)"
                    class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
                  ></textarea>
                </div>
              }

              <div class="flex justify-end gap-2 border-t border-themed pt-4">
                <button
                  type="button"
                  (click)="writeOff.set(null)"
                  class="h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {{ t('common.cancel') }}
                </button>
                <button
                  type="button"
                  (click)="confirmWriteOff()"
                  class="h-10 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.confirm') }}
                </button>
              </div>
            </div>
          </app-modal>
        </div>
      } @else {
        <div>
          <app-page-header [title]="t('workAdmin.notFound')" />
          <app-empty-state icon="book" [title]="t('workAdmin.notFound')">
            <a
              routerLink="/app/acervo"
              class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('collection.title') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class WorkAdminPageComponent {
  /** Vem de `withComponentInputBinding()` — a rota é `/app/obra/:id`. */
  readonly id = input('');

  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  private now = inject(NowService).attach();

  protected states = STATES;
  protected tab = signal(0);
  protected writeOff = signal<Copy | null>(null);
  protected nextState = signal<CopyState>('manutencao');
  protected note = signal('');

  protected work = computed(() => workById(this.store.works(), Number(this.id())));

  protected info = computed(() => {
    const work = this.work();
    return work
      ? availabilityOf(this.store.copies(), this.store.loans(), work.id)
      : { total: 0, available: 0, onLoan: 0, maintenance: 0, lost: 0 };
  });

  protected workCopies = computed(() => {
    const work = this.work();
    return work ? copiesOfWork(this.store.copies(), work.id) : [];
  });

  protected workSubjects = computed(() => {
    const work = this.work();
    if (!work) return [];
    return work.subjectIds
      .map((sid) => subjectById(this.store.subjects(), sid))
      .filter((s): s is Subject => Boolean(s));
  });

  protected facts = computed(() => {
    const work = this.work();
    if (!work) return [];
    const lang = this.lang();
    return [
      { key: 'work.isbn', value: work.isbn },
      { key: 'work.publisher', value: work.publisher },
      { key: 'work.year', value: String(work.year) },
      { key: 'work.edition', value: work.edition },
      { key: 'work.language', value: work.language },
      { key: 'work.pages', value: formatNumber(work.pages, lang) },
      { key: 'work.replacementValue', value: formatCurrency(work.replacementValue, lang) },
      { key: 'work.acquiredAt', value: formatDate(work.addedAt, lang) },
      { key: 'common.copy', value: formatNumber(this.info().total, lang) },
    ];
  });

  protected history = computed<HistoryRow[]>(() => {
    const work = this.work();
    if (!work) return [];
    const copies = this.store.copies();
    const readers = this.store.readers();
    const lang = this.lang();
    const now = this.now();

    return loansOfWork(this.store.loans(), copies, work.id)
      .slice(0, 30)
      .map((loan) => {
        const copy = copies.find((c) => c.id === loan.copyId);
        const reader = readerById(readers, loan.readerId);
        return {
          loan,
          tombo: copy?.tombo ?? '—',
          readerName: reader?.name ?? '—',
          lentAt: formatDate(loan.lentAt, lang),
          dueAt: formatDate(loan.dueAt, lang),
          returnedAt: loan.returnedAt ? formatDate(loan.returnedAt, lang) : '—',
          status: loanStatus(loan, now),
        };
      });
  });

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('workAdmin.tabRecord'), icon: 'file-text' },
    {
      label: `${this.transloco.translate('workAdmin.tabCopies')} (${this.workCopies().length})`,
      icon: 'layers',
    },
    { label: this.transloco.translate('workAdmin.tabHistory'), icon: 'clock' },
  ]);

  constructor() {
    effect(() => setLiteralTitle(this.work()?.title ?? ''));
  }

  protected addCopy() {
    const work = this.work();
    if (!work) return;
    const created = this.store.saveCopy({
      workId: work.id,
      shelf: this.workCopies()[0]?.shelf ?? '',
      state: 'acervo',
    });
    this.ui.notifySuccess(`${this.transloco.translate('workAdmin.copySaved')} — ${created.tombo}`);
  }

  protected askWriteOff(copy: Copy) {
    this.writeOff.set(copy);
    this.nextState.set(copy.state === 'acervo' ? 'manutencao' : 'acervo');
    this.note.set(copy.note ?? '');
  }

  protected confirmWriteOff() {
    const copy = this.writeOff();
    if (!copy) return;
    const state = this.nextState();
    this.store.setCopyState(copy.id, state, state === 'acervo' ? '' : this.note());
    this.writeOff.set(null);
    this.note.set('');
    this.ui.notifySuccess(this.transloco.translate('workAdmin.stateChanged'));
  }

  protected removeCopy(id: number) {
    this.store.removeCopy(id);
    this.ui.notifySuccess(this.transloco.translate('workAdmin.copyRemoved'));
  }
}
