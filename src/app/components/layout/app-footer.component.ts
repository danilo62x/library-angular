import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="surface-header border-t px-4 py-4 md:px-6 2xl:px-10" *transloco="let t">
      <div class="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('footer.rights') }}</p>
        <div class="flex flex-wrap items-center gap-4 text-xs text-muted">
          <a routerLink="/como-funciona" class="hover:text-brand-500">{{ t('footer.notice') }}</a>
          <a href="#" class="hover:text-brand-500">{{ t('footer.help') }}</a>
          <a href="#" class="hover:text-brand-500">{{ t('footer.privacy') }}</a>
        </div>
      </div>
    </footer>
  `,
})
export class AppFooterComponent {
  protected year = new Date().getFullYear();
}
