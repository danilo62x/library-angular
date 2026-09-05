import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { daysLeft, lateDaysOf } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Loan } from '@app/core/data/types';

/**
 * Semáforo do prazo.
 *
 * Verde com mais de três dias, âmbar de zero a três, vermelho em atraso — e
 * cinza quando o exemplar já voltou. Tudo derivado do vencimento e do `now`
 * recebido, nunca de um campo de situação gravado no empréstimo.
 */
@Component({
  selector: 'lb-due-badge',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loan().returnedAt !== null) {
      <span
        [class]="
          'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gray-100 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300 ' +
          pad()
        "
      >
        <app-icon name="check" [size]="12" [strokeWidth]="2.4" />
        {{ 'due.returned' | transloco: { date: returnedOn() } }}
      </span>
    } @else if (late() > 0) {
      <span
        [class]="
          'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-error-50 font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500 ' +
          pad()
        "
      >
        <app-icon name="alert-circle" [size]="12" [strokeWidth]="2.4" />
        {{ pl('due.late', late()) | transloco: { count: late() } }}
      </span>
    } @else {
      <span
        [class]="'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ' + pad() + ' ' + tone()"
      >
        <app-icon name="clock" [size]="12" [strokeWidth]="2.4" />
        @if (left() === 0) {
          {{ 'due.today' | transloco }}
        } @else {
          {{ pl('due.left', left()) | transloco: { count: left() } }}
        }
      </span>
    }
  `,
})
export class DueBadgeComponent {
  readonly loan = input.required<Loan>();
  /** O "agora" da página, resolvido uma vez lá em cima. */
  readonly now = input.required<number>();
  readonly size = input<'sm' | 'md'>('md');

  private lang = activeLang();
  protected pl = usePlural(this.lang);

  protected pad = computed(() => (this.size() === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'));
  protected late = computed(() => lateDaysOf(this.loan(), this.now()));
  protected left = computed(() => daysLeft(this.loan(), this.now()));
  protected returnedOn = computed(() => formatDate(this.loan().returnedAt ?? '', this.lang()));
  protected tone = computed(() =>
    this.left() <= 3
      ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500'
      : 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
  );
}
