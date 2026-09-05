import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UiService } from '@app/core/services/ui.service';
import { ToastStackComponent } from '@app/components/ui/toast-stack.component';
import { AppFooterComponent } from './app-footer.component';
import { AppHeaderComponent } from './app-header.component';
import { AppSidebarComponent } from './app-sidebar.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, AppSidebarComponent, AppHeaderComponent, AppFooterComponent, ToastStackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen overflow-hidden" style="background-color: var(--tx-body-bg)">
      <app-sidebar />

      @if (ui.sidebarMobileOpen()) {
        <div class="fixed inset-0 z-40 bg-gray-900/50 lg:hidden" (click)="ui.toggleSidebarMobile(false)"></div>
      }

      <div class="relative flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <app-header />
        <main class="flex-1">
          <div class="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10">
            <router-outlet />
          </div>
        </main>
        <app-footer />
      </div>

      <app-toast-stack />
    </div>
  `,
})
export class AppLayoutComponent {
  protected ui = inject(UiService);
}
