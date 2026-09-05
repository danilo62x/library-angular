import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { activeLoanOfCopy, copyStateOf, readerById } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Copy, Loan, Reader } from '@app/core/data/types';
import { StatusPillComponent } from './status-pill.component';

/**
 * Uma linha da lista de exemplares: tombo, localização e situação.
 *
 * A situação exibida é `copyStateOf`, que combina o estado do objeto com o
 * empréstimo ativo — um exemplar marcado "no acervo" mas com empréstimo em
 * aberto aparece como emprestado, e é quem está com ele que a linha mostra.
 */
@Component({
  selector: 'lb-copy-row',
  standalone: true,
  imports: [TranslocoModule, IconComponent, StatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      [class]="wrapperClass()"
      [attr.role]="clickable() ? 'button' : null"
      [attr.tabindex]="clickable() ? 0 : null"
      (click)="clickable() && selected$.emit(copy())"
      (keydown.enter)="clickable() && selected$.emit(copy())"
      *transloco="let t"
    >
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-muted dark:bg-gray-800"
      >
        <app-icon name="barcode" [size]="18" />
      </span>

      <div class="min-w-0 flex-1">
        <p class="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-heading">
          <span class="font-mono">{{ copy().tombo }}</span>
          <span class="text-xs font-normal text-muted">{{ copy().shelf }}</span>
        </p>
        <p class="mt-0.5 truncate text-xs text-muted">
          @if (holder(); as h) {
            {{ h.name }} · {{ t('due.dueAt') }} {{ dueAt() }}
          } @else if (copy().note) {
            {{ copy().note }}
          } @else {
            {{ t('work.acquiredAt') }} {{ acquiredAt() }}
          }
        </p>
      </div>

      <lb-status-pill kind="copy" [value]="state()" size="sm" />
      <ng-content />
    </div>
  `,
})
export class CopyRowComponent {
  readonly copy = input.required<Copy>();
  readonly loans = input<Loan[]>([]);
  readonly readers = input<Reader[]>([]);
  readonly selected = input(false);
  readonly clickable = input(false);
  /** Emitido quando a linha clicável é escolhida. */
  readonly selected$ = output<Copy>({ alias: 'onSelect' });

  private lang = activeLang();

  protected state = computed(() => copyStateOf(this.copy(), this.loans()));
  protected loan = computed(() => activeLoanOfCopy(this.loans(), this.copy().id));
  protected holder = computed(() => {
    const loan = this.loan();
    return loan && this.readers().length ? readerById(this.readers(), loan.readerId) : undefined;
  });
  protected dueAt = computed(() => {
    const loan = this.loan();
    return loan ? formatDate(loan.dueAt, this.lang()) : '';
  });
  protected acquiredAt = computed(() => formatDate(this.copy().acquiredAt, this.lang()));

  protected wrapperClass = computed(
    () =>
      'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ' +
      (this.selected() ? 'border-brand-500 bg-brand-25 dark:bg-brand-500/10' : 'border-themed') +
      (this.clickable() ? ' cursor-pointer hover:border-brand-300' : '')
  );
}
