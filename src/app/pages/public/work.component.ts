import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_READER_ID } from '@app/core/data/mock';
import {
  availabilityOf,
  copiesOfWork,
  holdQueue,
  positionOf,
  relatedWorks,
  subjectById,
  waitingCount,
  workBySlug,
} from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { BreadcrumbComponent } from '@app/components/ui/breadcrumb.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { WorkCoverComponent } from '@app/components/lb/work-cover.component';
import { WorkCardComponent } from '@app/components/lb/work-card.component';
import { AvailabilityPillComponent } from '@app/components/lb/availability-pill.component';
import { CopyRowComponent } from '@app/components/lb/copy-row.component';
import { HoldQueueComponent } from '@app/components/lb/hold-queue.component';

@Component({
  selector: 'app-work-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    BreadcrumbComponent,
    EmptyStateComponent,
    WorkCoverComponent,
    WorkCardComponent,
    AvailabilityPillComponent,
    CopyRowComponent,
    HoldQueueComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (work(); as work) {
        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <app-breadcrumb
            [items]="[
              { label: t('nav.home'), href: '/' },
              { label: t('nav.catalog'), href: '/acervo' },
              { label: work.title },
            ]"
          />

          <div class="mt-6 grid gap-8 lg:grid-cols-[300px_1fr]">
            <!-- ---- Capa e ação ---- -->
            <div>
              <div class="surface-card rounded-2xl border p-4">
                <lb-work-cover [work]="work" size="lg" />

                <div class="mt-4">
                  <lb-availability-pill [info]="info()" [detailed]="true" />
                  <p class="mt-2 text-xs text-muted">{{ t('availability.derived') }}</p>
                </div>

                @if (info().available > 0) {
                  <p
                    class="mt-4 flex items-center gap-2 rounded-lg bg-success-50 px-3 py-2 text-sm font-medium text-success-700 dark:bg-success-500/10 dark:text-success-500"
                  >
                    <app-icon name="check-circle" [size]="16" />
                    {{ t('work.available') }}
                  </p>
                } @else {
                  <p
                    class="mt-4 flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                  >
                    <app-icon name="clock" [size]="16" />
                    {{ t('work.unavailable') }}
                  </p>
                }

                @if (waiting() > 0) {
                  <p class="mt-2 text-xs text-muted">
                    {{ t(pl('work.waiting', waiting()), { count: waiting() }) }}
                  </p>
                }

                <button
                  type="button"
                  (click)="reserve()"
                  [disabled]="alreadyIn()"
                  class="focus-ring mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <app-icon name="bookmark" [size]="16" />
                  {{ alreadyIn() ? t('work.reserved') : t('work.reserve') }}
                </button>

                @if (alreadyIn() && myPosition() > 0) {
                  <p class="mt-2 text-center text-xs text-brand-600 dark:text-brand-400">
                    {{ t(pl('shelf.position', myPosition()), { count: myPosition() }) }}
                  </p>
                }

                <dl class="mt-5 space-y-2 border-t border-themed pt-4 text-sm">
                  <div class="flex items-baseline justify-between gap-3">
                    <dt class="text-muted">{{ t('work.replacementValue') }}</dt>
                    <dd class="font-medium text-heading">{{ replacement() }}</dd>
                  </div>
                  <p class="text-xs text-muted">{{ t('work.replacementHint') }}</p>
                </dl>
              </div>
            </div>

            <!-- ---- Ficha ---- -->
            <div class="min-w-0">
              <h1 class="text-2xl font-bold text-heading sm:text-title-sm">{{ work.title }}</h1>
              <p class="mt-1 text-base text-muted">{{ work.subtitle }}</p>
              <p class="mt-3 text-sm font-medium text-body">{{ authors() }}</p>

              <div class="mt-4 flex flex-wrap gap-2">
                @for (subject of workSubjects(); track subject.id) {
                  <a
                    routerLink="/acervo"
                    [queryParams]="{ assunto: subject.slug }"
                    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
                    [style.backgroundColor]="subject.color + '1f'"
                    [style.color]="subject.color"
                  >
                    <app-icon [name]="subject.icon" [size]="13" />
                    {{ subject.name }}
                  </a>
                }
              </div>

              <section class="mt-8">
                <h2 class="text-base font-semibold text-heading">{{ t('work.synopsis') }}</h2>
                <p class="mt-2 text-sm leading-relaxed text-body">{{ work.synopsis }}</p>
              </section>

              <dl class="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-themed pt-6 sm:grid-cols-3">
                @for (fact of facts(); track fact.key) {
                  <div>
                    <dt class="text-xs uppercase tracking-wide text-muted">{{ t(fact.key) }}</dt>
                    <dd class="mt-1 text-sm font-medium text-heading">{{ fact.value }}</dd>
                  </div>
                }
              </dl>

              <!-- ---- Exemplares ---- -->
              <section class="mt-10">
                <h2 class="text-base font-semibold text-heading">{{ t('work.copies') }}</h2>
                <p class="mt-1 text-sm text-muted">{{ t('work.copiesDesc') }}</p>

                <div class="mt-4 space-y-2">
                  @for (copy of workCopies(); track copy.id) {
                    <lb-copy-row [copy]="copy" [loans]="store.loans()" />
                  }
                </div>
              </section>

              <!-- ---- Fila ---- -->
              @if (queue().length > 0) {
                <section class="mt-10">
                  <h2 class="text-base font-semibold text-heading">{{ t('holds.title') }}</h2>
                  <p class="mt-1 text-sm text-muted">
                    {{ t('how.holdDesc', { days: store.rules().holdValidDays }) }}
                  </p>
                  <div class="surface-card mt-4 rounded-xl border px-4">
                    <lb-hold-queue [holds]="workHolds()" [readers]="store.readers()" [now]="now()" />
                  </div>
                </section>
              }
            </div>
          </div>

          <!-- ---- Relacionadas ---- -->
          @if (related().length > 0) {
            <section class="mt-14 border-t border-themed pt-10">
              <h2 class="mb-5 text-xl font-bold text-heading">{{ t('work.related') }}</h2>
              <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                @for (item of related(); track item.id) {
                  <lb-work-card
                    [work]="item"
                    [copies]="store.copies()"
                    [loans]="store.loans()"
                    [subjects]="store.subjects()"
                  />
                }
              </div>
            </section>
          }

          <p class="mt-10 text-xs text-muted">{{ t('work.acquiredAt') }} {{ addedAt() }}</p>
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20">
          <app-empty-state icon="book" [title]="t('work.notFound')" [description]="t('work.notFoundDesc')">
            <a
              routerLink="/acervo"
              class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('work.backToCatalog') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class WorkPageComponent {
  /** Vem de `withComponentInputBinding()` — a rota é `/obra/:slug`. */
  readonly slug = input('');

  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  protected now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected work = computed(() => workBySlug(this.store.works(), this.slug()));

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

  protected workHolds = computed(() => {
    const work = this.work();
    return work ? this.store.holds().filter((h) => h.workId === work.id) : [];
  });

  protected related = computed(() => {
    const work = this.work();
    return work ? relatedWorks(this.store.works(), work, 6) : [];
  });

  protected waiting = computed(() => {
    const work = this.work();
    return work ? waitingCount(this.store.holds(), work.id) : 0;
  });

  protected myPosition = computed(() => {
    const work = this.work();
    return work ? positionOf(this.store.holds(), work.id, VISITOR_READER_ID) : 0;
  });

  protected alreadyIn = computed(() =>
    this.workHolds().some(
      (h) => h.readerId === VISITOR_READER_ID && (h.status === 'fila' || h.status === 'disponivel')
    )
  );

  protected queue = computed(() => {
    const work = this.work();
    return work ? holdQueue(this.store.holds(), work.id) : [];
  });

  protected workSubjects = computed(() => {
    const work = this.work();
    if (!work) return [];
    return work.subjectIds
      .map((id) => subjectById(this.store.subjects(), id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  });

  protected authors = computed(() => this.work()?.authors.join(' · ') ?? '');
  protected replacement = computed(() =>
    formatCurrency(this.work()?.replacementValue ?? 0, this.lang())
  );
  protected addedAt = computed(() => formatDate(this.work()?.addedAt ?? '', this.lang()));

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
    ];
  });

  constructor() {
    effect(() => setLiteralTitle(this.work()?.title ?? ''));
  }

  protected reserve() {
    const work = this.work();
    if (!work) return;
    const hold = this.store.createHold(work.id, VISITOR_READER_ID, this.now());
    if (!hold) {
      this.ui.notifyWarning(this.transloco.translate('work.reserved'));
      return;
    }
    this.ui.notifySuccess(
      this.transloco.translate(hold.status === 'disponivel' ? 'work.reserveReady' : 'work.reserveDone')
    );
  }
}
