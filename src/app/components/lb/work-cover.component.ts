import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { lbImage } from '@app/core/data/mock';
import type { Work } from '@app/core/data/types';

type Size = 'sm' | 'md' | 'lg';

const DIMS: Record<Size, { w: number; h: number }> = {
  sm: { w: 160, h: 230 },
  md: { w: 320, h: 460 },
  lg: { w: 520, h: 740 },
};

/**
 * Capa da obra em proporção de livro (2:3).
 *
 * A imagem é determinística pela semente da obra, e a classe `object-cover`
 * ativa o fundo escuro de segurança do `styles.css` — se a foto não carregar, o
 * selo de disponibilidade sobreposto continua legível.
 */
@Component({
  selector: 'lb-work-cover',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img
      [src]="src()"
      [alt]="work().title"
      loading="lazy"
      [attr.width]="dims().w"
      [attr.height]="dims().h"
      [class]="'aspect-[2/3] w-full rounded-lg object-cover ' + extraClass()"
    />
  `,
})
export class WorkCoverComponent {
  readonly work = input.required<Work>();
  readonly size = input<Size>('md');
  readonly extraClass = input('');

  protected dims = computed(() => DIMS[this.size()]);
  protected src = computed(() => lbImage(this.work().coverSeed, this.dims().w, this.dims().h));
}
