import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { lbImage } from '@app/core/data/mock';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Copy, Loan, Reader, Work } from '@app/core/data/types';
import { DueBadgeComponent } from './due-badge.component';

/** Linha de empréstimo: obra, exemplar, prazo e ação. */
@Component({
  selector: 'lb-loan-row',
  standalone: true,
  imports: [RouterLink, TranslocoModule, DueBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center" *transloco="let t">
      <img
        [src]="cover()"
        alt=""
        [attr.width]="40"
        [attr.height]="60"
        loading="lazy"
        class="h-15 w-10 shrink-0 rounded object-cover"
      />

      <div class="min-w-0 flex-1">
        @if (linkWork()) {
          <a [routerLink]="['/obra', work().slug]" class="hover:text-brand-600 dark:hover:text-brand-400">
            <p class="truncate text-sm font-semibold text-heading">{{ work().title }}</p>
          </a>
        } @else {
          <p class="truncate text-sm font-semibold text-heading">{{ work().title }}</p>
        }
        <p class="mt-0.5 truncate text-xs text-muted">
          <span class="font-mono">{{ copy().tombo }}</span>
          @if (reader()) {
            · {{ reader()!.name }}
          }
          · {{ t('due.lentAt') }} {{ lentAt() }}
        </p>
        <ng-content select="[loanExtra]" />
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-3">
        <div class="text-right">
          <p class="text-[11px] uppercase tracking-wide text-muted">{{ t('due.dueAt') }}</p>
          <p class="text-sm font-medium text-heading">{{ dueAt() }}</p>
        </div>
        <lb-due-badge [loan]="loan()" [now]="now()" size="sm" />
        <ng-content />
      </div>
    </div>
  `,
})
export class LoanRowComponent {
  readonly loan = input.required<Loan>();
  readonly copy = input.required<Copy>();
  readonly work = input.required<Work>();
  readonly reader = input<Reader | undefined>(undefined);
  readonly now = input.required<number>();
  /** Link para a ficha pública da obra. */
  readonly linkWork = input(true);

  private lang = activeLang();

  protected cover = computed(() => lbImage(this.work().coverSeed, 80, 120));
  protected lentAt = computed(() => formatDate(this.loan().lentAt, this.lang()));
  protected dueAt = computed(() => formatDate(this.loan().dueAt, this.lang()));
}
