import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { availabilityOf, subjectById } from '@app/core/data/query';
import { usePlural } from '@app/lib/i18n';
import type { Copy, Loan, Subject, Work } from '@app/core/data/types';
import { AvailabilityPillComponent } from './availability-pill.component';
import { WorkCoverComponent } from './work-cover.component';

/**
 * Card da obra na vitrine e na busca.
 *
 * A disponibilidade vem de `availabilityOf`, calculada aqui a partir de
 * `copies` e `loans` — o card não recebe nem guarda um "disponível".
 */
@Component({
  selector: 'lb-work-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, AvailabilityPillComponent, WorkCoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (view() === 'list') {
      <a
        [routerLink]="['/obra', work().slug]"
        class="surface-card group flex gap-4 rounded-xl border p-4 transition hover:shadow-theme-md"
      >
        <div class="w-16 shrink-0 sm:w-20">
          <lb-work-cover [work]="work()" size="sm" />
        </div>
        <div class="min-w-0 flex-1">
          <p
            class="truncate text-sm font-semibold text-heading group-hover:text-brand-600 dark:group-hover:text-brand-400"
          >
            {{ work().title }}
          </p>
          <p class="truncate text-xs text-muted">{{ authors() }}</p>
          <p class="mt-1 text-xs text-muted">
            {{ work().publisher }} · {{ work().year }} · {{ work().edition }}
          </p>
          <div class="mt-2.5 flex flex-wrap items-center gap-2">
            <lb-availability-pill [info]="info()" size="sm" />
            @if (subject(); as s) {
              <span
                class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                [style.backgroundColor]="s.color + '1f'"
                [style.color]="s.color"
              >
                {{ s.name }}
              </span>
            }
          </div>
        </div>
        <div class="hidden shrink-0 flex-col items-end justify-center text-right sm:flex">
          <span class="text-xs text-muted">
            {{ pl('common.copiesCount', info().total) | transloco: { count: info().total } }}
          </span>
          @if (footer()) {
            <span class="mt-1 text-xs font-medium text-heading">{{ footer() }}</span>
          }
        </div>
      </a>
    } @else {
      <a
        [routerLink]="['/obra', work().slug]"
        class="surface-card group flex flex-col overflow-hidden rounded-xl border transition hover:shadow-theme-md"
      >
        <div class="relative isolate p-3 pb-0">
          <lb-work-cover [work]="work()" size="md" />
        </div>
        <div class="flex flex-1 flex-col p-4 pt-3">
          <p
            class="line-clamp-2 text-sm font-semibold text-heading group-hover:text-brand-600 dark:group-hover:text-brand-400"
          >
            {{ work().title }}
          </p>
          <p class="mt-1 truncate text-xs text-muted">{{ authors() }}</p>
          <div class="mt-auto pt-3">
            <lb-availability-pill [info]="info()" size="sm" />
            @if (footer()) {
              <p class="mt-2 text-[11px] text-muted">{{ footer() }}</p>
            }
          </div>
        </div>
      </a>
    }
  `,
})
export class WorkCardComponent {
  readonly work = input.required<Work>();
  readonly copies = input<Copy[]>([]);
  readonly loans = input<Loan[]>([]);
  readonly subjects = input<Subject[]>([]);
  readonly view = input<'grid' | 'list'>('grid');
  /** Rodapé opcional — a home usa para "N empréstimos". */
  readonly footer = input('');

  protected pl = usePlural();
  protected info = computed(() => availabilityOf(this.copies(), this.loans(), this.work().id));
  protected subject = computed(() => subjectById(this.subjects(), this.work().subjectIds[0]));
  protected authors = computed(() => this.work().authors.join(', '));
}
