import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { copyByTombo } from '@app/core/data/query';
import type { Copy } from '@app/core/data/types';

/**
 * O campo de tombo do balcão, com leitura simulada.
 *
 * O leitor de código de barras de uma biblioteca digita o tombo e dá Enter —
 * é exatamente o que este campo faz. O botão "simular leitura" sorteia um
 * tombo plausível para a aba atual, para a demonstração não exigir que
 * ninguém decore um número.
 */
@Component({
  selector: 'lb-circulation-scanner',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <form (ngSubmit)="submit(value())" class="flex flex-col gap-2 sm:flex-row">
        <div class="relative flex-1">
          <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <app-icon name="barcode" [size]="18" />
          </span>
          <input
            #field
            [ngModel]="value()"
            (ngModelChange)="onInput($event)"
            name="tombo"
            [placeholder]="placeholder() || t('circulation.scanPlaceholder')"
            class="focus-ring h-11 w-full rounded-lg border border-themed bg-transparent pl-10 pr-3 font-mono text-sm text-body"
          />
        </div>
        <div class="flex gap-2">
          <button
            type="submit"
            class="flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            <app-icon name="check" [size]="16" />
            {{ t('common.confirm') }}
          </button>
          <button
            type="button"
            (click)="simulate()"
            class="flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="zap" [size]="16" />
            {{ t('circulation.scanSimulate') }}
          </button>
        </div>
      </form>

      @if (error()) {
        <p class="mt-2 text-xs text-error-500">{{ error() }}</p>
      } @else {
        <p class="mt-2 text-xs text-muted">{{ t('circulation.scanHint') }}</p>
      }
    </div>
  `,
})
export class CirculationScannerComponent {
  readonly copies = input<Copy[]>([]);
  /** Tombos que a aba atual aceita — usado para sugerir uma leitura plausível. */
  readonly suggestFrom = input<Copy[]>([]);
  readonly placeholder = input('');
  readonly autoFocus = input(false);
  /** Emitido quando um tombo válido é lido. */
  readonly read = output<Copy>();

  private transloco = inject(TranslocoService);
  private field = viewChild<ElementRef<HTMLInputElement>>('field');

  protected value = signal('');
  protected error = signal('');

  constructor() {
    afterNextRender(() => {
      if (this.autoFocus()) this.field()?.nativeElement.focus();
    });
  }

  protected onInput(v: string) {
    this.value.set(v);
    this.error.set('');
  }

  protected submit(raw: string) {
    const tombo = raw.trim();
    if (!tombo) return;
    const copy = copyByTombo(this.copies(), tombo);
    if (!copy) {
      this.error.set(this.transloco.translate('circulation.scanNotFound', { tombo }));
      return;
    }
    this.error.set('');
    this.value.set('');
    this.read.emit(copy);
  }

  protected simulate() {
    const suggest = this.suggestFrom();
    const pool = suggest.length ? suggest : this.copies();
    if (!pool.length) return;
    // Sem aleatoriedade real: gira pela lista a partir do relógio, para a
    // demonstração variar sem depender de um sorteio escondido.
    const copy = pool[Math.floor(Date.now() / 1000) % pool.length];
    this.value.set(copy.tombo);
    this.submit(copy.tombo);
  }
}
