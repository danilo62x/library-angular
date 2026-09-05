import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { FineBreakdown } from '@app/core/data/types';

interface MemoLine {
  id: string;
  text: string;
  value: string;
  highlight: boolean;
}

/**
 * A memória do cálculo da multa.
 *
 * O componente não faz conta nenhuma: recebe o `FineBreakdown` de `fineFor` e
 * escreve, linha a linha, como se chegou ao valor — dias corridos, valor por
 * dia, subtotal, o teto do valor de reposição e, quando é o caso, a isenção
 * do perfil. É o que separa "a multa é 18,00" de "a multa é 18,00 porque".
 */
@Component({
  selector: 'lb-fine-memo',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="compact() ? '' : 'surface-card rounded-xl border p-4'" *transloco="let t">
      @if (!compact()) {
        <div class="mb-3">
          <p class="flex items-center gap-2 text-sm font-semibold text-heading">
            <app-icon name="calculator" [size]="16" class="text-brand-500" />
            {{ t('fines.memoTitle') }}
          </p>
          <p class="mt-0.5 text-xs text-muted">{{ t('fines.memoDesc') }}</p>
        </div>
      }

      <dl class="space-y-1.5 text-sm">
        @for (line of lines(); track line.id) {
          <div
            [class]="
              'flex items-baseline justify-between gap-3 ' +
              (line.highlight ? 'rounded-lg bg-warning-50 px-2 py-1 dark:bg-warning-500/10' : '')
            "
          >
            <dt
              [class]="line.highlight ? 'text-xs font-medium text-warning-700 dark:text-warning-500' : 'text-muted'"
            >
              {{ line.text }}
            </dt>
            @if (line.value) {
              <dd class="font-medium text-body tabular-nums">{{ line.value }}</dd>
            }
          </div>
        }
      </dl>

      <div class="mt-3 flex items-baseline justify-between gap-3 border-t border-themed pt-3">
        <span class="text-sm font-semibold text-heading">{{ t('fines.colAmount') }}</span>
        <span
          [class]="
            'text-lg font-bold tabular-nums ' +
            (breakdown().amount > 0 ? 'text-error-600 dark:text-error-500' : 'text-success-600')
          "
        >
          {{ amount() }}
        </span>
      </div>

      @if (growing() && breakdown().amount > 0 && !breakdown().capApplied) {
        <p class="mt-2 flex items-center gap-1.5 text-xs text-warning-600 dark:text-warning-500">
          <app-icon name="clock" [size]="13" />
          {{ t('fines.growing') }}
        </p>
      }
    </div>
  `,
})
export class FineMemoComponent {
  readonly breakdown = input.required<FineBreakdown>();
  /** Aviso de que a multa ainda está crescendo (exemplar não voltou). */
  readonly growing = input(false);
  readonly compact = input(false);

  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected amount = computed(() => formatCurrency(this.breakdown().amount, this.lang()));

  protected lines = computed<MemoLine[]>(() => {
    const lang = this.lang();
    const t = (key: string, params?: Record<string, unknown>) => this.transloco.translate(key, params);
    const money = (v: string) => formatCurrency(Number(v), lang);

    return this.breakdown().steps.map((step, i) => {
      const id = `${step.key}-${i}`;
      switch (step.key) {
        case 'days':
          return { id, text: t('fines.memo.days'), value: step.value, highlight: false };
        case 'perDay':
          return { id, text: t('fines.memo.perDay'), value: money(step.value), highlight: false };
        case 'subtotal':
          return { id, text: t('fines.memo.subtotal'), value: money(step.value), highlight: false };
        case 'cap':
          return { id, text: t('fines.memo.cap'), value: money(step.value), highlight: false };
        case 'capApplied':
          return {
            id,
            text: t('fines.memo.capApplied', { value: money(step.value) }),
            value: '',
            highlight: true,
          };
        default:
          return {
            id,
            text: t('fines.memo.exempt', { value: t('profile.' + step.value) }),
            value: '',
            highlight: true,
          };
      }
    });
  });
}
