import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { UiService, type CatalogView } from '@app/core/services/ui.service';
import { EMPTY_FILTERS, filterWorks, subjectBySlug, type CatalogFilters, type CatalogSort } from '@app/core/data/query';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { WorkCardComponent } from '@app/components/lb/work-card.component';

const PAGE_SIZE = 12;

const YEAR_RANGES = [
  { value: '2020-2026', label: '2020 — 2026' },
  { value: '2013-2019', label: '2013 — 2019' },
  { value: '2005-2012', label: '2005 — 2012' },
];

const SORTS: CatalogSort[] = ['recent', 'title', 'author', 'year', 'popular'];
const VIEWS: CatalogView[] = ['grid', 'list'];

@Component({
  selector: 'app-catalog-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    IconComponent,
    FilterBarComponent,
    FilterSelectComponent,
    PaginationComponent,
    EmptyStateComponent,
    WorkCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-2xl font-bold text-heading sm:text-title-sm">{{ t('catalog.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('catalog.subtitle') }}</p>
      </header>

      <app-filter-bar
        [search]="filters().term"
        (searchChange)="update({ term: $event })"
        [searchPlaceholder]="t('catalog.placeholder')"
      >
        <app-filter-select
          [value]="filters().subjectId ? String(filters().subjectId) : ''"
          (valueChange)="update({ subjectId: $event ? +$event : null })"
        >
          <option value="">{{ t('catalog.anySubject') }}</option>
          @for (subject of store.subjects(); track subject.id) {
            <option [value]="subject.id">{{ subject.name }}</option>
          }
        </app-filter-select>

        <app-filter-select [value]="filters().language" (valueChange)="update({ language: $event })">
          <option value="">{{ t('catalog.anyLanguage') }}</option>
          @for (code of languages(); track code) {
            <option [value]="code">{{ code }}</option>
          }
        </app-filter-select>

        <app-filter-select [value]="filters().year" (valueChange)="update({ year: $event })">
          <option value="">{{ t('catalog.anyYear') }}</option>
          @for (range of yearRanges; track range.value) {
            <option [value]="range.value">{{ range.label }}</option>
          }
        </app-filter-select>

        <app-filter-select
          [value]="filters().sort"
          (valueChange)="update({ sort: $any($event) })"
          [label]="t('common.sortBy')"
        >
          @for (sort of sorts; track sort) {
            <option [value]="sort">{{ t('catalog.sort.' + sort) }}</option>
          }
        </app-filter-select>

        <label class="flex cursor-pointer items-center gap-2 text-sm text-body">
          <input
            type="checkbox"
            [ngModel]="filters().onlyAvailable"
            (ngModelChange)="update({ onlyAvailable: $event })"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('catalog.onlyAvailable') }}
        </label>

        <div filterAction class="flex items-center gap-2">
          <div class="inline-flex overflow-hidden rounded-lg border border-themed">
            @for (mode of views; track mode) {
              <button
                type="button"
                (click)="ui.setCatalogView(mode)"
                [attr.aria-label]="t('common.' + mode)"
                [class]="
                  'flex h-9 w-9 items-center justify-center transition ' +
                  (ui.catalogView() === mode ? 'bg-brand-500 text-white' : 'text-muted hover:text-heading')
                "
              >
                <app-icon [name]="mode === 'grid' ? 'grid' : 'list'" [size]="16" />
              </button>
            }
          </div>
          @if (hasFilters()) {
            <button
              type="button"
              (click)="clear()"
              class="h-9 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.clearFilters') }}
            </button>
          }
        </div>
      </app-filter-bar>

      <p class="mb-4 text-sm text-muted">
        {{ t(pl('catalog.found', results().length), { count: results().length }) }}
      </p>

      @if (pageItems().length === 0) {
        <app-empty-state icon="book" [title]="t('catalog.empty')" [description]="t('catalog.emptyDesc')">
          <button
            type="button"
            (click)="clear()"
            class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.clearFilters') }}
          </button>
        </app-empty-state>
      } @else {
        <div
          [class]="
            ui.catalogView() === 'grid'
              ? 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6'
              : 'grid gap-3'
          "
        >
          @for (work of pageItems(); track work.id) {
            <lb-work-card
              [work]="work"
              [copies]="store.copies()"
              [loans]="store.loans()"
              [subjects]="store.subjects()"
              [view]="ui.catalogView()"
            />
          }
        </div>

        <div class="mt-10">
          <app-pagination [page]="page()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
        </div>
      }
    </div>
  `,
})
export class CatalogPageComponent {
  protected store = inject(LibraryService);
  protected ui = inject(UiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  protected yearRanges = YEAR_RANGES;
  protected sorts = SORTS;
  protected views = VIEWS;
  protected String = String;
  protected pl = usePlural();

  protected filters = signal<CatalogFilters>({ ...EMPTY_FILTERS });
  protected page = signal(1);

  private params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  constructor() {
    usePageTitle('catalog.title');
    // A URL manda: /acervo?q=...&assunto=...&ordem=...
    effect(() => {
      const params = this.params();
      const subject = params.get('assunto');
      const sort = params.get('ordem') as CatalogSort | null;
      this.filters.update((prev) => ({
        ...prev,
        term: params.get('q') ?? '',
        subjectId: subject ? (subjectBySlug(this.store.subjects(), subject)?.id ?? null) : null,
        sort: sort ?? prev.sort,
      }));
      this.page.set(1);
    });
  }

  protected languages = computed(() => Array.from(new Set(this.store.works().map((w) => w.language))).sort());

  protected results = computed(() =>
    filterWorks(this.store.works(), this.store.copies(), this.store.loans(), this.filters())
  );

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.results().length / PAGE_SIZE)));

  protected pageItems = computed(() =>
    this.results().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE)
  );

  protected hasFilters = computed(() => {
    const f = this.filters();
    return Boolean(f.term || f.subjectId || f.language || f.year || f.onlyAvailable);
  });

  protected update(patch: Partial<CatalogFilters>) {
    this.filters.update((prev) => ({ ...prev, ...patch }));
    this.page.set(1);
  }

  protected clear() {
    this.filters.set({ ...EMPTY_FILTERS });
    this.page.set(1);
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }
}
