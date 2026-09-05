import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthService } from '@app/core/services/auth.service';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { overdueLoans } from '@app/core/data/query';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { usePlural } from '@app/lib/i18n';

interface NavItem {
  to: string;
  labelKey: string;
  icon: string;
  exact?: boolean;
}

const SECTIONS: { titleKey: string; items: NavItem[] }[] = [
  {
    titleKey: 'appNav.counterSection',
    items: [
      { to: '/app', labelKey: 'appNav.dashboard', icon: 'dashboard', exact: true },
      { to: '/app/circulacao', labelKey: 'appNav.circulation', icon: 'barcode' },
      { to: '/app/reservas', labelKey: 'appNav.holds', icon: 'bookmark' },
      { to: '/app/multas', labelKey: 'appNav.fines', icon: 'banknote' },
    ],
  },
  {
    titleKey: 'appNav.collectionSection',
    items: [
      { to: '/app/acervo', labelKey: 'appNav.collection', icon: 'book' },
      { to: '/app/leitores', labelKey: 'appNav.readers', icon: 'users' },
      { to: '/app/relatorios', labelKey: 'appNav.reports', icon: 'bar-chart' },
    ],
  },
  {
    titleKey: 'appNav.accountSection',
    items: [{ to: '/app/configuracoes', labelKey: 'appNav.settings', icon: 'settings' }],
  },
];

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      [style.width]="ui.sidebarCollapsed() ? '90px' : '280px'"
      [class]="
        'surface-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-y-hidden border-r px-4 transition-[transform,width] duration-300 lg:static lg:translate-x-0 ' +
        (ui.sidebarMobileOpen() ? 'translate-x-0' : '-translate-x-full')
      "
      *transloco="let t"
    >
      <div [class]="'flex items-center pb-6 pt-7 ' + (ui.sidebarCollapsed() ? 'justify-center' : 'justify-between')">
        <a routerLink="/app" class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-theme-sm">
            <app-icon name="library" [size]="18" />
          </span>
          @if (!ui.sidebarCollapsed()) {
            <span data-brand-text class="text-lg font-semibold">{{ t('brand') }}</span>
          }
        </a>
        @if (!ui.sidebarCollapsed()) {
          <button
            type="button"
            class="is-sidebar-inactive hidden h-8 w-8 items-center justify-center rounded-lg border border-themed lg:flex"
            (click)="ui.toggleSidebar()"
            [title]="t('appNav.collapse')"
          >
            <app-icon name="chevron-right" [size]="14" class="rotate-180" />
          </button>
        }
      </div>

      <div class="no-scrollbar flex flex-col gap-5 overflow-y-auto pb-4">
        @for (section of sections; track section.titleKey) {
          <nav>
            @if (!ui.sidebarCollapsed()) {
              <h3 class="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider">{{ t(section.titleKey) }}</h3>
            }
            <ul class="flex flex-col gap-1">
              @for (item of section.items; track item.to) {
                <li>
                  <a
                    [routerLink]="item.to"
                    routerLinkActive
                    [routerLinkActiveOptions]="{ exact: !!item.exact }"
                    #rla="routerLinkActive"
                    [class]="navLinkClass(rla.isActive)"
                    [title]="ui.sidebarCollapsed() ? t(item.labelKey) : ''"
                    (click)="ui.toggleSidebarMobile(false)"
                  >
                    <app-icon [name]="item.icon" [size]="20" />
                    @if (!ui.sidebarCollapsed()) {
                      <span class="min-w-0 flex-1 truncate">{{ t(item.labelKey) }}</span>
                    }
                    @if (!ui.sidebarCollapsed() && item.to === '/app/multas' && overdue() > 0) {
                      <span class="rounded-full bg-error-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {{ overdue() }}
                      </span>
                    }
                    @if (!ui.sidebarCollapsed() && item.to === '/app/reservas' && ready() > 0) {
                      <span class="rounded-full bg-success-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {{ ready() }}
                      </span>
                    }
                  </a>
                </li>
              }
            </ul>
          </nav>
        }
      </div>

      <div class="mt-auto space-y-3 border-t border-themed py-4">
        @if (!ui.sidebarCollapsed()) {
          <div class="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10">
            <p class="text-xs font-medium text-muted">{{ t('appNav.readyTitle') }}</p>
            <p class="mt-0.5 text-sm font-semibold text-heading">
              {{ pl('appNav.readyDesc', ready()) | transloco: { count: ready() } }}
            </p>
            <a
              routerLink="/app/reservas"
              class="mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-brand-500 text-xs font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('appNav.openCirculation') }}
            </a>
          </div>
        }
        <button
          type="button"
          [class]="navLinkClass(false)"
          [title]="ui.sidebarCollapsed() ? t('appNav.logout') : ''"
          (click)="logout()"
        >
          <app-icon name="logout" [size]="20" />
          @if (!ui.sidebarCollapsed()) {
            <span>{{ t('appNav.logout') }}</span>
          }
        </button>
      </div>
    </aside>
  `,
})
export class AppSidebarComponent {
  protected ui = inject(UiService);
  private auth = inject(AuthService);
  private store = inject(LibraryService);
  private router = inject(Router);
  private now = inject(NowService).attach();

  protected sections = SECTIONS;
  protected pl = usePlural();
  protected overdue = computed(() => overdueLoans(this.store.loans(), this.now()).length);
  protected ready = computed(() => this.store.holds().filter((h) => h.status === 'disponivel').length);

  protected navLinkClass(active: boolean) {
    return `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      this.ui.sidebarCollapsed() ? 'justify-center' : ''
    } ${active ? 'is-sidebar-active' : 'is-sidebar-inactive'}`;
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
