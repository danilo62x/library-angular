import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { lbImage } from '@app/core/data/mock';
import { activeLoans, mostBorrowed, newArrivals, worksOfSubject } from '@app/core/data/query';
import { formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { WorkCardComponent } from '@app/components/lb/work-card.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslocoModule, IconComponent, WorkCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- ---- Busca em destaque ---- -->
      <section class="relative isolate overflow-hidden border-b border-themed">
        <div class="absolute inset-0">
          <img [src]="hero" alt="" class="h-full w-full object-cover" />
          <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm"></div>
        </div>

        <div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div class="max-w-3xl">
            <p
              class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur"
            >
              <app-icon name="library" [size]="13" />
              {{ t('home.hero.eyebrow') }}
            </p>
            <h1 class="mt-5 text-3xl font-bold text-white sm:text-title-md lg:text-title-lg">
              {{ t('home.hero.title') }}
            </h1>
            <p class="mt-4 max-w-2xl text-base text-white/80">{{ t('home.hero.subtitle') }}</p>

            <form (ngSubmit)="submitSearch()" class="mt-8 flex flex-col gap-3 sm:flex-row">
              <div class="relative flex-1">
                <span class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                  <app-icon name="search" [size]="20" />
                </span>
                <input
                  name="q"
                  [ngModel]="term()"
                  (ngModelChange)="term.set($event)"
                  [placeholder]="t('home.hero.placeholder')"
                  [attr.aria-label]="t('common.search')"
                  class="focus-ring h-13 w-full rounded-xl border border-white/20 bg-white/95 py-3.5 pl-12 pr-4 text-sm text-gray-900 placeholder:text-gray-500 dark:bg-gray-dark/95 dark:text-white"
                />
              </div>
              <button
                type="submit"
                class="flex h-13 items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 py-3.5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="search" [size]="17" />
                {{ t('home.hero.cta') }}
              </button>
            </form>

            <div class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
              <a routerLink="/acervo" class="inline-flex items-center gap-1.5 hover:text-white">
                <app-icon name="filter" [size]="15" />
                {{ t('home.hero.advanced') }}
              </a>
              <a routerLink="/como-funciona" class="inline-flex items-center gap-1.5 hover:text-white">
                <app-icon name="help" [size]="15" />
                {{ t('home.hero.secondary') }}
              </a>
            </div>
          </div>

          <dl class="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
            @for (stat of stats(); track stat.labelKey) {
              <div class="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <dt class="flex items-center gap-2 text-xs text-white/70">
                  <app-icon [name]="stat.icon" [size]="15" />
                  {{ t(stat.labelKey) }}
                </dt>
                <dd class="mt-2 text-2xl font-bold text-white">{{ stat.value }}</dd>
              </div>
            }
          </dl>
        </div>
      </section>

      <!-- ---- Novidades ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="text-xl font-bold text-heading sm:text-title-sm">{{ t('home.newArrivals') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.newArrivalsDesc') }}</p>
          </div>
          <a
            routerLink="/acervo"
            [queryParams]="{ ordem: 'recent' }"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            {{ t('common.viewAll') }}
            <app-icon name="arrow-right" [size]="16" />
          </a>
        </div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          @for (work of arrivals(); track work.id) {
            <lb-work-card [work]="work" [copies]="store.copies()" [loans]="store.loans()" [subjects]="store.subjects()" />
          }
        </div>
      </section>

      <!-- ---- Mais emprestados ---- -->
      <section class="border-y border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 class="text-xl font-bold text-heading sm:text-title-sm">{{ t('home.mostBorrowed') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('home.mostBorrowedDesc') }}</p>
            </div>
            <a
              routerLink="/acervo"
              [queryParams]="{ ordem: 'popular' }"
              class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              {{ t('common.viewAll') }}
              <app-icon name="arrow-right" [size]="16" />
            </a>
          </div>

          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            @for (row of popular(); track row.work.id) {
              <lb-work-card
                [work]="row.work"
                [copies]="store.copies()"
                [loans]="store.loans()"
                [subjects]="store.subjects()"
                view="list"
                [footer]="t(pl('home.borrowedTimes', row.count), { count: row.count })"
              />
            }
          </div>
        </div>
      </section>

      <!-- ---- Coleções ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="mb-6">
          <h2 class="text-xl font-bold text-heading sm:text-title-sm">{{ t('home.subjects') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.subjectsDesc') }}</p>
        </div>

        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          @for (row of subjectRows(); track row.subject.id) {
            <a
              routerLink="/acervo"
              [queryParams]="{ assunto: row.subject.slug }"
              class="surface-card group flex items-center gap-3 rounded-xl border p-4 transition hover:shadow-theme-md"
            >
              <span
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                [style.backgroundColor]="row.subject.color + '1f'"
                [style.color]="row.subject.color"
              >
                <app-icon [name]="row.subject.icon" [size]="20" />
              </span>
              <div class="min-w-0">
                <p
                  class="truncate text-sm font-semibold text-heading group-hover:text-brand-600 dark:group-hover:text-brand-400"
                >
                  {{ row.subject.name }}
                </p>
                <p class="text-xs text-muted">
                  {{ t(pl('common.worksCount', row.count), { count: row.count }) }}
                </p>
              </div>
            </a>
          }
        </div>
      </section>

      <!-- ---- Horário e unidades ---- -->
      <section class="border-t border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div class="mb-6">
            <h2 class="text-xl font-bold text-heading sm:text-title-sm">{{ t('home.hours') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.hoursDesc') }}</p>
          </div>

          <div class="grid gap-5 md:grid-cols-3">
            @for (branch of store.branches(); track branch.id) {
              <article class="surface-card overflow-hidden rounded-2xl border">
                <img [src]="branchImage(branch.coverSeed)" alt="" loading="lazy" class="h-36 w-full object-cover" />
                <div class="p-5">
                  <h3 class="text-base font-semibold text-heading">{{ branch.name }}</h3>
                  <p class="mt-1 flex items-start gap-1.5 text-sm text-muted">
                    <app-icon name="map-pin" [size]="15" class="mt-0.5" />
                    {{ branch.address }}
                  </p>
                  <dl class="mt-4 space-y-2 border-t border-themed pt-3 text-sm">
                    <div class="flex items-center justify-between gap-3">
                      <dt class="text-muted">{{ t('home.weekdays') }}</dt>
                      <dd class="font-medium text-heading">{{ branch.weekdays }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <dt class="text-muted">{{ t('home.saturday') }}</dt>
                      <dd class="font-medium text-heading">{{ branch.saturday }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <dt class="text-muted"><app-icon name="phone" [size]="14" class="inline" /></dt>
                      <dd class="font-medium text-heading">{{ branch.phone }}</dd>
                    </div>
                  </dl>
                </div>
              </article>
            }
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomePageComponent {
  protected store = inject(LibraryService);
  private router = inject(Router);
  private lang = activeLang();

  protected pl = usePlural(this.lang);
  protected term = signal('');
  protected hero = lbImage('hero-biblioteca', 1600, 900);

  protected arrivals = computed(() => newArrivals(this.store.works(), 6));
  protected popular = computed(() =>
    mostBorrowed(this.store.works(), this.store.loans(), this.store.copies(), 6)
  );

  protected stats = computed(() => {
    const lang = this.lang();
    const out = activeLoans(this.store.loans()).length;
    return [
      { icon: 'book', labelKey: 'home.stats.works', value: formatNumber(this.store.works().length, lang) },
      { icon: 'layers', labelKey: 'home.stats.copies', value: formatNumber(this.store.copies().length, lang) },
      {
        icon: 'users',
        labelKey: 'home.stats.readers',
        value: formatNumber(this.store.readers().filter((r) => r.active).length, lang),
      },
      { icon: 'clock', labelKey: 'home.stats.loans', value: formatNumber(out, lang) },
    ];
  });

  protected subjectRows = computed(() =>
    this.store.subjects().map((subject) => ({
      subject,
      count: worksOfSubject(this.store.works(), subject.id).length,
    }))
  );

  constructor() {
    usePageTitle();
    // Mantém a página no mesmo "agora" das demais telas.
    inject(NowService).attach();
  }

  protected branchImage(seed: string) {
    return lbImage(seed, 640, 320);
  }

  protected submitSearch() {
    const q = this.term().trim();
    this.router.navigate(['/acervo'], { queryParams: q ? { q } : {} });
  }
}
