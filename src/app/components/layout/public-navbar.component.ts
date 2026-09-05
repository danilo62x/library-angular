import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthService } from '@app/core/services/auth.service';
import { LibraryService } from '@app/core/services/library.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_READER_ID } from '@app/core/data/mock';
import { activeLoansOfReader, holdsOfReader } from '@app/core/data/query';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { LanguageSwitcherComponent } from '@app/components/ui/language-switcher.component';

const LINKS = [
  { to: '/', key: 'nav.home', exact: true },
  { to: '/acervo', key: 'nav.catalog', exact: false },
  { to: '/minha-estante', key: 'nav.myShelf', exact: false },
  { to: '/como-funciona', key: 'nav.howItWorks', exact: false },
];

@Component({
  selector: 'app-public-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslocoModule, IconComponent, LanguageSwitcherComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      [class]="
        'sticky top-0 z-40 border-b transition-colors ' +
        (scrolled() ? 'surface-header border-themed backdrop-blur' : 'border-transparent bg-transparent')
      "
      *transloco="let t"
    >
      <div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <a routerLink="/" class="flex shrink-0 items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white shadow-theme-md">
            <app-icon name="library" [size]="18" />
          </span>
          <span class="text-lg font-bold text-heading">{{ t('brand') }}</span>
        </a>

        <nav class="ml-6 hidden items-center gap-1 lg:flex">
          @for (l of links; track l.to) {
            <a
              [routerLink]="l.to"
              routerLinkActive="text-brand-600 dark:text-brand-400"
              [routerLinkActiveOptions]="{ exact: l.exact }"
              class="rounded-lg px-3 py-2 text-sm font-medium text-body transition hover:text-heading"
            >
              {{ t(l.key) }}
              @if (l.to === '/minha-estante' && myCount() > 0) {
                <span
                  class="ml-1.5 rounded-full bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                >
                  {{ myCount() }}
                </span>
              }
            </a>
          }
        </nav>

        <div class="ml-auto flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            (click)="ui.toggleDarkMode()"
            [attr.aria-label]="t('common.theme')"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon [name]="ui.darkMode() ? 'sun' : 'moon'" [size]="18" />
          </button>
          <app-language-switcher />

          @if (auth.isAuthenticated()) {
            <a
              routerLink="/app"
              class="hidden h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex"
            >
              {{ t('nav.dashboard') }}
            </a>
          } @else {
            <a
              routerLink="/login"
              class="hidden h-10 items-center rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800 sm:flex"
            >
              {{ t('nav.login') }}
            </a>
            <a
              routerLink="/registro"
              class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex"
            >
              <app-icon name="user" [size]="16" />
              {{ t('nav.register') }}
            </a>
          }

          <button
            type="button"
            (click)="mobileOpen.set(!mobileOpen())"
            class="flex h-10 w-10 items-center justify-center rounded-lg text-body lg:hidden"
            aria-label="Menu"
          >
            <app-icon [name]="mobileOpen() ? 'x' : 'menu'" [size]="22" />
          </button>
        </div>
      </div>

      @if (mobileOpen()) {
        <div class="surface-card border-t border-themed lg:hidden">
          <nav class="flex flex-col gap-1 px-4 py-4 sm:px-6">
            @for (l of links; track l.to) {
              <a
                [routerLink]="l.to"
                class="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                {{ t(l.key) }}
              </a>
            }
            <div class="mt-2 flex flex-col gap-2 border-t border-themed pt-3">
              @if (auth.isAuthenticated()) {
                <a
                  routerLink="/app"
                  class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white"
                >
                  {{ t('nav.dashboard') }}
                </a>
              } @else {
                <a
                  routerLink="/login"
                  class="flex h-11 items-center justify-center rounded-lg border border-themed text-sm font-medium text-body"
                >
                  {{ t('nav.login') }}
                </a>
                <a
                  routerLink="/registro"
                  class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white"
                >
                  {{ t('nav.register') }}
                </a>
              }
            </div>
          </nav>
        </div>
      }
    </header>
  `,
})
export class PublicNavbarComponent {
  protected ui = inject(UiService);
  protected auth = inject(AuthService);
  private store = inject(LibraryService);
  private router = inject(Router);

  protected links = LINKS;
  protected mobileOpen = signal(false);
  protected scrolled = signal(false);

  // O contador é a soma do que o visitante tem em mãos com as filas em que está.
  protected myCount = computed(
    () =>
      activeLoansOfReader(this.store.loans(), VISITOR_READER_ID).length +
      holdsOfReader(this.store.holds(), VISITOR_READER_ID).filter(
        (h) => h.status === 'fila' || h.status === 'disponivel'
      ).length
  );

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => this.mobileOpen.set(false));
    this.onScroll();
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 8);
  }
}
