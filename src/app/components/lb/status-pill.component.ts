import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import type { CopyState, FineStatus, HoldStatus, LoanStatus, ReaderProfile } from '@app/core/data/types';

type Tone = 'brand' | 'success' | 'warning' | 'error' | 'info' | 'gray';

const TONE: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400',
  success: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  warning: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  error: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
  info: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  gray: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

const DOT: Record<Tone, string> = {
  brand: 'bg-brand-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  info: 'bg-blue-light-500',
  gray: 'bg-gray-400',
};

const COPY_TONE: Record<CopyState, Tone> = {
  acervo: 'success',
  emprestado: 'warning',
  manutencao: 'info',
  extraviado: 'error',
};

const LOAN_TONE: Record<LoanStatus, Tone> = {
  ativo: 'success',
  devolvido: 'gray',
  atrasado: 'error',
};

const HOLD_TONE: Record<HoldStatus, Tone> = {
  fila: 'brand',
  disponivel: 'success',
  retirada: 'gray',
  expirada: 'warning',
  cancelada: 'gray',
};

const FINE_TONE: Record<FineStatus, Tone> = {
  aberta: 'error',
  paga: 'success',
  isenta: 'info',
};

const PROFILE_TONE: Record<ReaderProfile, Tone> = {
  aluno: 'brand',
  professor: 'info',
  comunidade: 'gray',
};

/** Cada vocabulário do domínio tem o seu espaço de chaves no arquivo de i18n. */
const NAMESPACE: Record<PillKind, string> = {
  copy: 'copyState',
  loan: 'loanStatus',
  hold: 'holdStatus',
  fine: 'fineStatus',
  profile: 'profile',
};

export type PillKind = 'copy' | 'loan' | 'hold' | 'fine' | 'profile';

/** Um selo para cada vocabulário do domínio, com a mesma gramática visual. */
@Component({
  selector: 'lb-status-pill',
  standalone: true,
  imports: [TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      [class]="
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ' + pad() + ' ' + tone()
      "
    >
      <span [class]="'h-1.5 w-1.5 rounded-full ' + dot()"></span>
      {{ key() | transloco }}
    </span>
  `,
})
export class StatusPillComponent {
  readonly kind = input<PillKind>('copy');
  readonly value = input<string>('');
  readonly size = input<'sm' | 'md'>('md');

  private toneOf = computed<Tone>(() => {
    const v = this.value();
    switch (this.kind()) {
      case 'copy':
        return COPY_TONE[v as CopyState] ?? 'gray';
      case 'loan':
        return LOAN_TONE[v as LoanStatus] ?? 'gray';
      case 'hold':
        return HOLD_TONE[v as HoldStatus] ?? 'gray';
      case 'fine':
        return FINE_TONE[v as FineStatus] ?? 'gray';
      default:
        return PROFILE_TONE[v as ReaderProfile] ?? 'gray';
    }
  });

  protected key = computed(() => NAMESPACE[this.kind()] + '.' + this.value());
  protected tone = computed(() => TONE[this.toneOf()]);
  protected dot = computed(() => DOT[this.toneOf()]);
  protected pad = computed(() => (this.size() === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'));
}
