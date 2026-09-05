import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { usePlural } from '@app/lib/i18n';
import type { AvailabilityInfo } from '@app/core/data/types';

const EMPTY: AvailabilityInfo = { total: 0, available: 0, onLoan: 0, maintenance: 0, lost: 0 };

/**
 * O selo de disponibilidade.
 *
 * Recebe a contagem já derivada por `availabilityOf` — nunca um campo gravado
 * na obra. Verde quando existe exemplar em `acervo` sem empréstimo ativo,
 * cinza quando não existe.
 */
@Component({
  selector: 'lb-availability-pill',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex flex-wrap items-center gap-1.5">
      <span [class]="'inline-flex items-center gap-1.5 rounded-full font-medium ' + pad() + ' ' + tone()">
        <span [class]="'h-1.5 w-1.5 rounded-full ' + (free() ? 'bg-success-500' : 'bg-gray-400')"></span>
        @if (free()) {
          {{ pl('availability.available', info().available) | transloco: { count: info().available } }}
        } @else {
          {{ 'availability.none' | transloco }}
        }
      </span>

      @if (detailed() && info().onLoan > 0) {
        <span
          [class]="
            'inline-flex items-center gap-1 rounded-full bg-warning-50 font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500 ' +
            pad()
          "
        >
          <app-icon name="clock" [size]="12" />
          {{ pl('availability.onLoan', info().onLoan) | transloco: { count: info().onLoan } }}
        </span>
      }
      @if (detailed() && info().maintenance > 0) {
        <span
          [class]="
            'inline-flex items-center gap-1 rounded-full bg-blue-light-50 font-medium text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500 ' +
            pad()
          "
        >
          <app-icon name="wrench" [size]="12" />
          {{ pl('availability.maintenance', info().maintenance) | transloco: { count: info().maintenance } }}
        </span>
      }
      @if (detailed() && info().lost > 0) {
        <span
          [class]="
            'inline-flex items-center gap-1 rounded-full bg-error-50 font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500 ' +
            pad()
          "
        >
          <app-icon name="alert-circle" [size]="12" />
          {{ pl('availability.lost', info().lost) | transloco: { count: info().lost } }}
        </span>
      }
    </span>
  `,
})
export class AvailabilityPillComponent {
  readonly info = input<AvailabilityInfo>(EMPTY);
  readonly size = input<'sm' | 'md'>('md');
  /** Mostra também emprestados, manutenção e extravio. */
  readonly detailed = input(false);

  protected pl = usePlural();
  protected free = computed(() => this.info().available > 0);
  protected pad = computed(() => (this.size() === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'));
  protected tone = computed(() =>
    this.free()
      ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
      : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
  );
}
