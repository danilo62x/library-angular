import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import {
  averageDelay,
  circulationByMonth,
  circulationByProfile,
  circulationBySubject,
  idleWorks,
  lateDaysOf,
} from '@app/core/data/query';
import { formatDate, formatNumber, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { ReaderProfile, Subject } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { KpiCardComponent } from '@app/components/lb/kpi-card.component';

const PROFILES: ReaderProfile[] = ['aluno', 'professor', 'comunidade'];

const MONTH_LOCALE: Record<string, string> = { 'pt-BR': 'pt-BR', es: 'es-ES', en: 'en-US' };

interface IdleRow {
  id: number;
  title: string;
  authors: string;
  subject?: Subject;
  lastLoanLabel: string;
  idleDays: number;
}

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    EmptyStateComponent,
    KpiCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('reports.title')"
        [subtitle]="t('reports.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('reports.title') }]"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <lb-kpi-card
          [label]="t('reports.totalLoans')"
          [value]="totalLoans()"
          icon="book-open"
          accent="brand"
        />
        <lb-kpi-card
          [label]="t('reports.returnRate')"
          [value]="onTimeRate()"
          icon="check-circle"
          accent="success"
        />
        <lb-kpi-card
          [label]="t('reports.averageDelay')"
          [value]="t(pl('common.daysCount', delay()), { count: delay() })"
          icon="clock"
          accent="warning"
          [hint]="t('reports.averageDelayDesc')"
        />
        <lb-kpi-card
          [label]="t('home.stats.copies')"
          [value]="totalCopies()"
          icon="layers"
          accent="info"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <!-- ---- Por mês ---- -->
        <section class="surface-card rounded-2xl border p-5">
          <div class="mb-4">
            <h2 class="text-base font-semibold text-heading">{{ t('reports.byMonth') }}</h2>
            <p class="mt-0.5 text-sm text-muted">{{ t('reports.byMonthDesc') }}</p>
          </div>
          <app-apex-chart
            type="bar"
            [height]="280"
            [series]="monthSeries()"
            [options]="monthOptions()"
          />
        </section>

        <!-- ---- Por perfil ---- -->
        <section class="surface-card rounded-2xl border p-5">
          <div class="mb-4">
            <h2 class="text-base font-semibold text-heading">{{ t('reports.byProfile') }}</h2>
            <p class="mt-0.5 text-sm text-muted">{{ t('how.termsDesc') }}</p>
          </div>
          <app-apex-chart
            type="donut"
            [height]="280"
            [series]="profileSeries()"
            [options]="profileOptions()"
          />
        </section>
      </div>

      <!-- ---- Por assunto ---- -->
      <section class="surface-card mt-6 rounded-2xl border p-5">
        <div class="mb-4">
          <h2 class="text-base font-semibold text-heading">{{ t('reports.bySubject') }}</h2>
          <p class="mt-0.5 text-sm text-muted">{{ t('reports.bySubjectDesc') }}</p>
        </div>
        <app-apex-chart type="bar" [height]="320" [series]="subjectSeries()" [options]="subjectOptions()" />
      </section>

      <!-- ---- Acervo parado ---- -->
      <section class="surface-card mt-6 rounded-2xl border">
        <div class="border-b border-themed p-5">
          <h2 class="text-base font-semibold text-heading">{{ t('reports.idle') }}</h2>
          <p class="mt-0.5 text-sm text-muted">{{ t('reports.idleDesc') }}</p>
        </div>

        @if (idle().length === 0) {
          <app-empty-state icon="check-circle" [title]="t('reports.idleEmpty')" />
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[640px] text-sm">
              <thead>
                <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('common.work') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('common.subject') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('reports.idleColLast') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('reports.idleColDays') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-themed">
                @for (row of idle(); track row.id) {
                  <tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td class="px-5 py-3">
                      <a
                        [routerLink]="['/app/obra', row.id]"
                        class="block max-w-sm truncate font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {{ row.title }}
                      </a>
                      <span class="block max-w-sm truncate text-xs text-muted">{{ row.authors }}</span>
                    </td>
                    <td class="px-5 py-3">
                      @if (row.subject; as subject) {
                        <span
                          class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          [style.backgroundColor]="subject.color + '1f'"
                          [style.color]="subject.color"
                        >
                          {{ subject.name }}
                        </span>
                      }
                    </td>
                    <td class="px-5 py-3 text-body">
                      {{ row.lastLoanLabel || t('common.never') }}
                    </td>
                    <td class="px-5 py-3 font-medium text-warning-700 tabular-nums dark:text-warning-500">
                      {{ t(pl('common.daysCount', row.idleDays), { count: row.idleDays }) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
})
export class ReportsPageComponent {
  private store = inject(LibraryService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  private now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  private byMonth = computed(() => circulationByMonth(this.store.loans(), 12, this.now()));
  private bySubject = computed(() =>
    circulationBySubject(this.store.loans(), this.store.copies(), this.store.works(), this.store.subjects())
  );
  private byProfile = computed(() => circulationByProfile(this.store.loans(), this.store.readers()));

  protected delay = computed(() => averageDelay(this.store.loans(), this.now()));
  protected totalLoans = computed(() => formatNumber(this.store.loans().length, this.lang()));
  protected totalCopies = computed(() => formatNumber(this.store.copies().length, this.lang()));

  protected onTimeRate = computed(() => {
    const now = this.now();
    const returned = this.store.loans().filter((l) => l.returnedAt !== null);
    const onTime = returned.filter((l) => lateDaysOf(l, now) === 0).length;
    return formatPercent(returned.length ? onTime / returned.length : 0, this.lang());
  });

  protected idle = computed<IdleRow[]>(() => {
    const lang = this.lang();
    const subjects = this.store.subjects();
    return idleWorks(this.store.works(), this.store.loans(), this.store.copies(), 90, this.now(), 10).map(
      (row) => ({
        id: row.work.id,
        title: row.work.title,
        authors: row.work.authors.join(', '),
        subject: subjects.find((s) => s.id === row.work.subjectIds[0]),
        lastLoanLabel: row.lastLoanAt ? formatDate(row.lastLoanAt, lang) : '',
        idleDays: row.idleDays,
      })
    );
  });

  private monthLabels = computed(() => {
    const lang = this.lang();
    const locale = MONTH_LOCALE[lang] ?? 'pt-BR';
    return this.byMonth().map((point) =>
      new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(point.label))
    );
  });

  protected monthSeries = computed(() => [
    { name: this.transloco.translate('dashboard.loansSeries'), data: this.byMonth().map((p) => p.loans) },
  ]);

  protected monthOptions = computed<ApexOptions>(() => ({
    xaxis: { categories: this.monthLabels() },
    colors: ['#7a5af8'],
    plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
  }));

  protected profileSeries = computed(() => PROFILES.map((p) => this.byProfile()[p]));

  protected profileOptions = computed<ApexOptions>(() => ({
    labels: PROFILES.map((p) => this.transloco.translate('profile.' + p)),
    colors: ['#7a5af8', '#0ba5ec', '#98a2b3'],
    legend: { position: 'bottom' },
  }));

  protected subjectSeries = computed(() => [
    { name: this.transloco.translate('dashboard.loansSeries'), data: this.bySubject().map((r) => r.count) },
  ]);

  protected subjectOptions = computed<ApexOptions>(() => ({
    xaxis: { categories: this.bySubject().map((r) => r.subject.name) },
    colors: this.bySubject().map((r) => r.subject.color),
    plotOptions: { bar: { horizontal: true, borderRadius: 4, distributed: true } },
    legend: { show: false },
  }));

  constructor() {
    usePageTitle('reports.title');
  }
}
