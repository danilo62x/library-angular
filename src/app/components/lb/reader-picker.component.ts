import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { activeLoansOfReader } from '@app/core/data/query';
import type { Loan, Reader, Rules } from '@app/core/data/types';
import { StatusPillComponent } from './status-pill.component';

interface Hit {
  reader: Reader;
  inHand: number;
  max: number;
}

/**
 * Busca de leitor no balcão.
 *
 * Cada resultado já mostra o que decide o empréstimo: o perfil (que define
 * prazo e limite), quantos itens a pessoa tem em mãos contra o máximo do
 * perfil, e se o cadastro está suspenso.
 */
@Component({
  selector: 'lb-reader-picker',
  standalone: true,
  imports: [FormsModule, TranslocoModule, AvatarComponent, IconComponent, StatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (value(); as reader) {
        <div
          class="flex items-center gap-3 rounded-xl border border-brand-300 bg-brand-25 p-4 dark:border-brand-500/40 dark:bg-brand-500/10"
        >
          <app-avatar [src]="reader.avatar" [name]="reader.name" size="md" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-heading">{{ reader.name }}</p>
            <p class="truncate text-xs text-muted">
              {{ reader.registration }} ·
              {{ t('circulation.inHand', { items: selectedInHand(), max: selectedMax() }) }}
            </p>
          </div>
          <lb-status-pill kind="profile" [value]="reader.profile" size="sm" />
          <button
            type="button"
            (click)="changed.emit(null)"
            class="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-heading"
            [attr.aria-label]="t('common.remove')"
          >
            <app-icon name="x" [size]="16" />
          </button>
        </div>
      } @else {
        <div>
          <div class="relative">
            <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <app-icon name="search" [size]="16" />
            </span>
            <input
              [ngModel]="term()"
              (ngModelChange)="term.set($event)"
              [placeholder]="t('circulation.readerPlaceholder')"
              class="focus-ring h-11 w-full rounded-lg border border-themed bg-transparent pl-9 pr-3 text-sm text-body"
            />
          </div>

          @if (term().trim()) {
            <ul class="mt-2 divide-y divide-themed overflow-hidden rounded-xl border border-themed">
              @for (hit of results(); track hit.reader.id) {
                <li>
                  <button
                    type="button"
                    (click)="pick(hit.reader)"
                    class="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <app-avatar [src]="hit.reader.avatar" [name]="hit.reader.name" size="sm" />
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm font-medium text-heading">{{ hit.reader.name }}</p>
                      <p class="truncate text-xs text-muted">
                        {{ hit.reader.registration }} ·
                        {{ t('circulation.inHand', { items: hit.inHand, max: hit.max }) }}
                      </p>
                    </div>
                    @if (!hit.reader.active) {
                      <span
                        class="rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
                      >
                        {{ t('readers.suspended') }}
                      </span>
                    }
                    <lb-status-pill kind="profile" [value]="hit.reader.profile" size="sm" />
                  </button>
                </li>
              } @empty {
                <li class="px-4 py-6 text-center text-sm text-muted">{{ t('circulation.noReader') }}</li>
              }
            </ul>
          }
        </div>
      }
    </ng-container>
  `,
})
export class ReaderPickerComponent {
  readonly readers = input<Reader[]>([]);
  readonly loans = input<Loan[]>([]);
  readonly rules = input.required<Rules>();
  readonly value = input<Reader | null>(null);
  readonly limit = input(6);
  readonly changed = output<Reader | null>();

  protected term = signal('');

  protected results = computed<Hit[]>(() => {
    const q = this.term().trim().toLowerCase();
    if (!q) return [];
    return this.readers()
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.registration.toLowerCase().includes(q)
      )
      .slice(0, this.limit())
      .map((reader) => ({
        reader,
        inHand: activeLoansOfReader(this.loans(), reader.id).length,
        max: this.rules().term[reader.profile].maxItems,
      }));
  });

  protected selectedInHand = computed(() => {
    const r = this.value();
    return r ? activeLoansOfReader(this.loans(), r.id).length : 0;
  });
  protected selectedMax = computed(() => {
    const r = this.value();
    return r ? this.rules().term[r.profile].maxItems : 0;
  });

  protected pick(reader: Reader) {
    this.changed.emit(reader);
    this.term.set('');
  }
}
