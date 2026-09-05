import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { availabilityOf, holdExpired, refreshAllHolds, workById } from '@app/core/data/query';
import { usePlural } from '@app/lib/i18n';
import type { AvailabilityInfo, Hold, HoldStatus, Work } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { HoldQueueComponent } from '@app/components/lb/hold-queue.component';
import { AvailabilityPillComponent } from '@app/components/lb/availability-pill.component';

const STATUSES: HoldStatus[] = ['fila', 'disponivel', 'retirada', 'expirada', 'cancelada'];

interface Group {
  work: Work;
  holds: Hold[];
  info: AvailabilityInfo;
}

@Component({
  selector: 'app-holds-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    IconComponent,
    EmptyStateComponent,
    HoldQueueComponent,
    AvailabilityPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('holds.title')"
        [subtitle]="t('holds.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('holds.title') }]"
      >
        <button
          type="button"
          (click)="handleRefresh()"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="refresh-cw" [size]="17" />
          {{ t('holds.refresh') }}
        </button>
      </app-page-header>

      @if (ready().length > 0) {
        <div
          class="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-success-200 bg-success-50 p-4 text-sm text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500"
        >
          <app-icon name="bookmark" [size]="18" />
          <span class="font-medium">
            {{ t(pl('holds.readyBanner', ready().length), { count: ready().length }) }}
          </span>
          @if (expiredNow() > 0) {
            <span
              class="rounded-full bg-warning-100 px-2.5 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/20 dark:text-warning-500"
            >
              {{ t('holds.expiredToday') }} · {{ expiredNow() }}
            </span>
          }
        </div>
      }

      <app-filter-bar
        [search]="term()"
        (searchChange)="term.set($event)"
        [searchPlaceholder]="t('catalog.placeholder')"
      >
        <app-filter-select [value]="status()" (valueChange)="status.set($event)">
          <option value="">{{ t('holds.anyStatus') }}</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ t('holdStatus.' + s) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (groups().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="bookmark" [title]="t('holds.empty')" [description]="t('holds.emptyDesc')" />
        </div>
      } @else {
        <div class="space-y-5">
          @for (group of groups(); track group.work.id) {
            <section class="surface-card rounded-2xl border">
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-themed p-5">
                <div class="min-w-0">
                  <a
                    [routerLink]="['/app/obra', group.work.id]"
                    class="truncate text-base font-semibold text-heading hover:text-brand-600 dark:hover:text-brand-400"
                  >
                    {{ t('holds.queueOf', { title: group.work.title }) }}
                  </a>
                  <p class="truncate text-xs text-muted">{{ group.work.authors.join(', ') }}</p>
                </div>
                <lb-availability-pill [info]="group.info" size="sm" />
              </div>

              <div class="px-5">
                <lb-hold-queue
                  [holds]="group.holds"
                  [readers]="store.readers()"
                  [now]="now()"
                  [showClosed]="true"
                  [actions]="holdActions"
                />
              </div>
            </section>
          }
        </div>
      }

      <p class="mt-5 text-xs text-muted">{{ t('how.holdDesc', { days: store.rules().holdValidDays }) }}</p>

      <ng-template #holdActions let-hold>
        @if (hold.status === 'disponivel' || hold.status === 'fila') {
          <div class="flex items-center gap-1">
            @if (hold.status === 'disponivel') {
              <button
                type="button"
                (click)="pickUp(hold.id)"
                class="flex h-8 items-center gap-1.5 rounded-lg border border-themed px-2.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <app-icon name="check" [size]="14" />
                {{ t('holds.pickUp') }}
              </button>
            }
            <button
              type="button"
              (click)="cancel(hold.id)"
              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-error-50 hover:text-error-500 dark:hover:bg-error-500/10"
              [title]="t('holds.cancel')"
            >
              <app-icon name="x" [size]="16" />
            </button>
          </div>
        }
      </ng-template>
    </div>
  `,
})
export class HoldsPageComponent {
  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  protected now = inject(NowService).attach();
  protected pl = usePlural();

  protected statuses = STATUSES;
  protected term = signal('');
  protected status = signal('');

  protected ready = computed(() => this.store.holds().filter((h) => h.status === 'disponivel'));
  protected expiredNow = computed(() => this.ready().filter((h) => holdExpired(h, this.now())).length);

  // Uma fila por obra: agrupar aqui deixa a posição visível como o que ela é,
  // um índice na ordem de chegada, e não um número gravado na reserva.
  protected groups = computed<Group[]>(() => {
    const works = this.store.works();
    const copies = this.store.copies();
    const loans = this.store.loans();
    const status = this.status();
    const term = this.term().trim().toLowerCase();

    const byWork = new Map<number, Hold[]>();
    for (const hold of this.store.holds()) {
      if (status && hold.status !== status) continue;
      const work = workById(works, hold.workId);
      if (!work) continue;
      if (term && !work.title.toLowerCase().includes(term)) continue;
      byWork.set(hold.workId, [...(byWork.get(hold.workId) ?? []), hold]);
    }

    return Array.from(byWork.entries())
      .map(([workId, list]) => ({
        work: workById(works, workId)!,
        holds: list,
        info: availabilityOf(copies, loans, workId),
      }))
      .sort((a, b) => {
        const openA = a.holds.filter((h) => h.status === 'fila' || h.status === 'disponivel').length;
        const openB = b.holds.filter((h) => h.status === 'fila' || h.status === 'disponivel').length;
        return openB - openA;
      });
  });

  constructor() {
    usePageTitle('holds.title');
  }

  protected handleRefresh() {
    // O `now` da página entra como parâmetro: a mesma passada, repetida com a
    // mesma data, produz sempre a mesma fila.
    const now = this.now();
    const preview = refreshAllHolds(this.store.holds(), now, this.store.rules());
    this.store.refreshHolds(now);
    if (preview.expired.length || preview.promoted) {
      this.ui.notifySuccess(this.transloco.translate('holds.refreshDone'));
    } else {
      this.ui.notify(this.transloco.translate('holds.refreshNothing'), 'info');
    }
  }

  protected pickUp(id: number) {
    this.store.pickUpHold(id, this.now());
    this.ui.notifySuccess(this.transloco.translate('holds.pickedUp'));
  }

  protected cancel(id: number) {
    this.store.cancelHold(id);
    this.ui.notifySuccess(this.transloco.translate('holds.canceled'));
  }
}
