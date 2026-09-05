import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { ReaderProfile } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';

const PROFILES: ReaderProfile[] = ['aluno', 'professor', 'comunidade'];
const FAQ_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5'];

const TONE: Record<string, string> = {
  warning: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-500',
  info: 'bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  error: 'bg-error-50 text-error-500 dark:bg-error-500/15',
};

const REFUSALS = [
  { icon: 'users', key: 'how.renewQueue', tone: 'warning' },
  { icon: 'undo', key: 'how.renewLimit', tone: 'info' },
  { icon: 'alert-circle', key: 'how.renewLate', tone: 'error' },
];

// O exemplo da multa usa a mesma conta da tela de devolução: 6 dias de
// atraso, teto no valor de reposição.
const EXAMPLE_CAP = 120;
const EXAMPLE_DAYS = 6;

@Component({
  selector: 'app-how-it-works-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-10 text-center">
        <span
          class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
        >
          <app-icon name="help" [size]="24" />
        </span>
        <h1 class="mt-5 text-2xl font-bold text-heading sm:text-title-sm">{{ t('how.title') }}</h1>
        <p class="mx-auto mt-2 max-w-2xl text-sm text-muted">{{ t('how.subtitle') }}</p>
      </header>

      <!-- ---- Prazo por perfil ---- -->
      <section class="surface-card rounded-2xl border p-6">
        <h2 class="text-lg font-semibold text-heading">{{ t('how.termsTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('how.termsDesc') }}</p>

        <div class="mt-5 overflow-x-auto">
          <table class="w-full min-w-[420px] text-sm">
            <thead>
              <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                <th class="py-2 pr-4 font-medium">{{ t('how.profileCol') }}</th>
                <th class="py-2 pr-4 font-medium">{{ t('how.daysCol') }}</th>
                <th class="py-2 pr-4 font-medium">{{ t('how.itemsCol') }}</th>
                <th class="py-2 font-medium">{{ t('how.renewalsCol') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-themed">
              @for (row of terms(); track row.profile) {
                <tr>
                  <td class="py-3 pr-4 font-medium text-heading">{{ t('profile.' + row.profile) }}</td>
                  <td class="py-3 pr-4 text-body">
                    {{ t(pl('common.daysCount', row.days), { count: row.days }) }}
                  </td>
                  <td class="py-3 pr-4 text-body">{{ row.maxItems }}</td>
                  <td class="py-3 text-body">{{ row.maxRenewals }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- ---- Renovação ---- -->
      <section class="surface-card mt-6 rounded-2xl border p-6">
        <h2 class="text-lg font-semibold text-heading">{{ t('how.renewTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('how.renewDesc') }}</p>

        <ul class="mt-5 space-y-3">
          @for (item of refusals; track item.key) {
            <li class="flex items-start gap-3">
              <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ' + tone(item.tone)">
                <app-icon [name]="item.icon" [size]="17" />
              </span>
              <p class="pt-1.5 text-sm text-body">{{ t(item.key) }}</p>
            </li>
          }
        </ul>
      </section>

      <!-- ---- Multa ---- -->
      <section class="surface-card mt-6 rounded-2xl border p-6">
        <h2 class="text-lg font-semibold text-heading">{{ t('how.fineTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('how.fineDesc') }}</p>

        <p class="mt-4 rounded-xl bg-gray-50 px-4 py-3 font-mono text-sm text-body dark:bg-gray-900/50">
          {{ t('how.fineFormula', { value: perDay() }) }}
        </p>

        <p class="mt-4 text-sm text-body">
          {{ t('how.fineExample', { cap: exampleCap(), amount: exampleAmount() }) }}
        </p>

        @for (profile of store.rules().fineExempt; track profile) {
          <p
            class="mt-3 flex items-center gap-2 rounded-lg bg-success-50 px-3 py-2 text-sm text-success-700 dark:bg-success-500/10 dark:text-success-500"
          >
            <app-icon name="shield-check" [size]="16" />
            {{ t('how.fineExempt', { profile: t('profile.' + profile) }) }}
          </p>
        }
      </section>

      <!-- ---- Fila ---- -->
      <section class="surface-card mt-6 rounded-2xl border p-6">
        <h2 class="text-lg font-semibold text-heading">{{ t('how.holdTitle') }}</h2>
        <p class="mt-2 text-sm text-body">{{ t('how.holdDesc', { days: store.rules().holdValidDays }) }}</p>
      </section>

      <!-- ---- FAQ ---- -->
      <section class="mt-10">
        <h2 class="mb-4 text-lg font-semibold text-heading">{{ t('how.faqTitle') }}</h2>
        <div class="surface-card divide-y divide-themed overflow-hidden rounded-2xl border">
          @for (key of faqKeys; track key; let i = $index) {
            <div>
              <button
                type="button"
                (click)="open.set(open() === i ? null : i)"
                [attr.aria-expanded]="open() === i"
                class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span class="text-sm font-medium text-heading">{{ t('how.faq.' + key) }}</span>
                <app-icon
                  name="chevron-down"
                  [size]="18"
                  [class]="'shrink-0 text-muted transition-transform ' + (open() === i ? 'rotate-180' : '')"
                />
              </button>
              @if (open() === i) {
                <p class="px-5 pb-5 text-sm leading-relaxed text-body">
                  {{ t('how.faq.' + answerKey(key)) }}
                </p>
              }
            </div>
          }
        </div>
      </section>

      <div class="mt-10 text-center">
        <a
          routerLink="/acervo"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="search" [size]="16" />
          {{ t('home.hero.cta') }}
        </a>
      </div>
    </div>
  `,
})
export class HowItWorksPageComponent {
  protected store = inject(LibraryService);
  private lang = activeLang();

  protected refusals = REFUSALS;
  protected faqKeys = FAQ_KEYS;
  protected open = signal<number | null>(0);
  protected pl = usePlural(this.lang);

  protected terms = computed(() =>
    PROFILES.map((profile) => ({ profile, ...this.store.rules().term[profile] }))
  );

  protected perDay = computed(() => formatCurrency(this.store.rules().finePerDay, this.lang()));
  protected exampleCap = computed(() => formatCurrency(EXAMPLE_CAP, this.lang()));
  protected exampleAmount = computed(() =>
    formatCurrency(Math.min(EXAMPLE_DAYS * this.store.rules().finePerDay, EXAMPLE_CAP), this.lang())
  );

  constructor() {
    usePageTitle('how.title');
  }

  protected tone(key: string) {
    return TONE[key];
  }

  protected answerKey(key: string) {
    return key.replace('q', 'a');
  }
}
