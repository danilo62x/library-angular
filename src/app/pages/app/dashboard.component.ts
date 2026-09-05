import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import {
  circulationByDay,
  collectionUsage,
  copyById,
  dashboardKpis,
  lateDaysOf,
  mostBorrowed,
  overdueLoans,
  readerById,
  workById,
} from '@app/core/data/query';
import {
  formatCurrency,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatPercent,
} from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Copy, Loan, Reader, Work } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { KpiCardComponent } from '@app/components/lb/kpi-card.component';
import { DueBadgeComponent } from '@app/components/lb/due-badge.component';

interface CriticalRow {
  loan: Loan;
  copy: Copy;
  work: Work;
  reader: Reader;
  lateDays: number;
  dueAt: string;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    KpiCardComponent,
    DueBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')">
        <a
          routerLink="/app/circulacao"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="barcode" [size]="17" />
          {{ t('dashboard.goCirculation') }}
        </a>
      </app-page-header>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <lb-kpi-card
          [label]="t('dashboard.loansToday')"
          [value]="fmt(kpis().loansToday)"
          icon="book-open"
          accent="brand"
          [footer]="t('dashboard.activeLoans') + ': ' + fmt(kpis().activeLoans)"
        />
        <lb-kpi-card
          [label]="t('dashboard.returnsToday')"
          [value]="fmt(kpis().returnsToday)"
          icon="undo"
          accent="success"
          [footer]="t('dashboard.readyHolds') + ': ' + fmt(kpis().readyHolds)"
        />
        <lb-kpi-card
          [label]="t('dashboard.overdue')"
          [value]="fmt(kpis().overdue)"
          icon="alert-circle"
          accent="error"
          [footer]="t('dashboard.usage') + ': ' + usageLabel()"
        />
        <lb-kpi-card
          [label]="t('dashboard.openFines')"
          [value]="openFines()"
          icon="banknote"
          accent="warning"
          [footer]="t('fines.memoDesc')"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <!-- ---- Circulação por dia ---- -->
        <section class="surface-card rounded-2xl border p-5 xl:col-span-2">
          <div class="mb-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.circulation') }}</h2>
            <p class="mt-0.5 text-sm text-muted">{{ t('dashboard.circulationDesc') }}</p>
          </div>
          <app-apex-chart type="area" [series]="chartSeries()" [options]="chartOptions()" [height]="300" />
        </section>

        <!-- ---- Mais emprestadas ---- -->
        <section class="surface-card rounded-2xl border p-5">
          <h2 class="mb-4 text-base font-semibold text-heading">{{ t('dashboard.topWorks') }}</h2>
          <ul class="space-y-3">
            @for (row of top(); track row.work.id; let i = $index) {
              <li class="flex items-center gap-3">
                <span
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-400"
                >
                  {{ i + 1 }}
                </span>
                <div class="min-w-0 flex-1">
                  <a
                    [routerLink]="['/app/obra', row.work.id]"
                    class="block truncate text-sm font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                  >
                    {{ row.work.title }}
                  </a>
                  <p class="truncate text-xs text-muted">{{ row.work.authors.join(', ') }}</p>
                </div>
                <span class="shrink-0 text-sm font-semibold text-heading tabular-nums">
                  {{ fmt(row.count) }}
                </span>
              </li>
            }
          </ul>
        </section>
      </div>

      <!-- ---- Atrasos críticos ---- -->
      <section class="surface-card mt-6 rounded-2xl border">
        <div class="flex flex-wrap items-end justify-between gap-3 border-b border-themed p-5">
          <div>
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.criticalOverdue') }}</h2>
            <p class="mt-0.5 text-sm text-muted">{{ t('dashboard.criticalDesc') }}</p>
          </div>
          <a
            routerLink="/app/multas"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            {{ t('appNav.fines') }}
            <app-icon name="arrow-right" [size]="16" />
          </a>
        </div>

        @if (critical().length === 0) {
          <app-empty-state icon="check-circle" [title]="t('dashboard.noOverdue')" />
        } @else {
          <ul class="divide-y divide-themed">
            @for (row of critical(); track row.loan.id) {
              <li class="flex flex-wrap items-center gap-3 p-4 sm:px-5">
                <app-avatar [src]="row.reader.avatar" [name]="row.reader.name" size="sm" />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-medium text-heading">{{ row.work.title }}</p>
                  <p class="truncate text-xs text-muted">
                    {{ row.reader.name }} · <span class="font-mono">{{ row.copy.tombo }}</span> ·
                    {{ t('due.dueAt') }} {{ row.dueAt }}
                  </p>
                </div>
                <span class="text-sm font-semibold text-error-600 tabular-nums dark:text-error-500">
                  {{ t(pl('due.late', row.lateDays), { count: row.lateDays }) }}
                </span>
                <lb-due-badge [loan]="row.loan" [now]="now()" size="sm" />
              </li>
            }
          </ul>
        }
      </section>
    </div>
  `,
})
export class DashboardPageComponent {
  private store = inject(LibraryService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  // O "agora" da página inteira: um valor só, passado para todas as derivações.
  protected now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected kpis = computed(() =>
    dashboardKpis(
      this.store.loans(),
      this.store.copies(),
      this.store.works(),
      this.store.readers(),
      this.store.fines(),
      this.store.holds(),
      this.store.rules(),
      this.now()
    )
  );

  private series = computed(() => circulationByDay(this.store.loans(), 14, this.now()));

  protected top = computed(() =>
    mostBorrowed(this.store.works(), this.store.loans(), this.store.copies(), 5)
  );

  protected usageLabel = computed(() =>
    formatPercent(collectionUsage(this.store.copies(), this.store.loans()), this.lang())
  );

  protected openFines = computed(() => formatCurrency(this.kpis().openFines, this.lang()));

  protected critical = computed<CriticalRow[]>(() => {
    const copies = this.store.copies();
    const works = this.store.works();
    const readers = this.store.readers();
    const lang = this.lang();
    const now = this.now();

    return overdueLoans(this.store.loans(), now)
      .slice(0, 6)
      .map((loan) => {
        const copy = copyById(copies, loan.copyId);
        const work = copy ? workById(works, copy.workId) : undefined;
        const reader = readerById(readers, loan.readerId);
        if (!copy || !work || !reader) return null;
        return {
          loan,
          copy,
          work,
          reader,
          lateDays: lateDaysOf(loan, now),
          dueAt: formatDate(loan.dueAt, lang),
        } satisfies CriticalRow;
      })
      .filter((r): r is CriticalRow => r !== null);
  });

  protected chartSeries = computed(() => [
    { name: this.transloco.translate('dashboard.loansSeries'), data: this.series().map((p) => p.loans) },
    { name: this.transloco.translate('dashboard.returnsSeries'), data: this.series().map((p) => p.returns) },
  ]);

  protected chartOptions = computed<ApexOptions>(() => {
    const lang = this.lang();
    return {
      chart: { stacked: false },
      xaxis: {
        categories: this.series().map((p) => formatDayMonth(p.date, lang)),
        axisBorder: { show: false },
      },
      yaxis: { labels: { formatter: (v: number) => String(Math.round(v)) } },
      colors: ['#7a5af8', '#12b76a'],
      stroke: { curve: 'smooth', width: 2 },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.3, opacityTo: 0 } },
      legend: { position: 'top', horizontalAlign: 'right' },
    };
  });

  constructor() {
    usePageTitle('dashboard.title');
  }

  protected fmt(value: number) {
    return formatNumber(value, this.lang());
  }
}
