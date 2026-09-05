import { ChangeDetectionStrategy, Component, TemplateRef, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoModule } from '@jsverse/transloco';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { holdDaysLeft, holdExpired, readerById } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Hold, Reader } from '@app/core/data/types';
import { StatusPillComponent } from './status-pill.component';

const OPEN: Hold['status'][] = ['disponivel', 'fila'];

interface QueueLine {
  hold: Hold;
  /** `null` na reserva separada e nas encerradas — só a fila é numerada. */
  position: number | null;
  reader?: Reader;
  left: number;
  expired: boolean;
  when: string;
}

/**
 * A fila de reserva da obra.
 *
 * A posição não é gravada: é o índice na ordem de `createdAt` entre as reservas
 * em `fila`. A reserva já separada no balcão aparece no topo, fora da
 * numeração, com o prazo de retirada e o aviso de vencimento.
 */
@Component({
  selector: 'lb-hold-queue',
  standalone: true,
  imports: [NgTemplateOutlet, TranslocoModule, AvatarComponent, IconComponent, StatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (lines().length === 0) {
        <p class="py-6 text-center text-sm text-muted">{{ emptyLabel() || t('holds.empty') }}</p>
      } @else {
        <ul class="divide-y divide-themed">
          @for (line of lines(); track line.hold.id) {
            <li class="flex items-center gap-3 py-3">
              <span [class]="'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ' + badge(line)">
                @if (line.position !== null) {
                  {{ line.position }}
                } @else {
                  <app-icon
                    [name]="line.hold.status === 'disponivel' ? 'check' : 'minus'"
                    [size]="15"
                    [strokeWidth]="2.6"
                  />
                }
              </span>

              <app-avatar [src]="line.reader?.avatar" [name]="line.reader?.name" size="sm" />

              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-heading">{{ line.reader?.name ?? '—' }}</p>
                <p class="truncate text-xs text-muted">
                  @if (line.hold.status === 'disponivel' && line.hold.expiresAt) {
                    @if (line.expired) {
                      <span class="text-error-500">{{ t('holds.expiredToday') }}</span>
                    } @else {
                      {{ t('holds.expiresAt') }} {{ line.when }} ·
                      {{ pl('holds.expiresIn', line.left) | transloco: { count: line.left } }}
                    }
                  } @else {
                    {{ t('holds.createdAt') }} {{ line.when }}
                  }
                </p>
              </div>

              <lb-status-pill kind="hold" [value]="line.hold.status" size="sm" />
              @if (actions()) {
                <div class="shrink-0">
                  <ng-container [ngTemplateOutlet]="actions()!" [ngTemplateOutletContext]="{ $implicit: line.hold }" />
                </div>
              }
            </li>
          }
        </ul>
      }
    </ng-container>
  `,
})
export class HoldQueueComponent {
  /** Reservas da obra, já filtradas — a ordenação da fila é feita aqui. */
  readonly holds = input<Hold[]>([]);
  readonly readers = input<Reader[]>([]);
  readonly now = input(0);
  /** Mostra também retiradas, expiradas e canceladas. */
  readonly showClosed = input(false);
  readonly emptyLabel = input('');
  readonly actions = input<TemplateRef<{ $implicit: Hold }> | null>(null);

  private lang = activeLang();
  protected pl = usePlural(this.lang);

  protected lines = computed<QueueLine[]>(() => {
    const holds = this.holds();
    const lang = this.lang();
    const now = this.now();

    const ready = holds
      .filter((h) => h.status === 'disponivel')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const queued = holds
      .filter((h) => h.status === 'fila')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const closed = this.showClosed()
      ? holds.filter((h) => !OPEN.includes(h.status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];

    const build = (hold: Hold, position: number | null): QueueLine => ({
      hold,
      position,
      reader: readerById(this.readers(), hold.readerId),
      left: holdDaysLeft(hold, now),
      expired: holdExpired(hold, now),
      when: formatDate(
        hold.status === 'disponivel' && hold.expiresAt ? hold.expiresAt : hold.createdAt,
        lang
      ),
    });

    return [
      ...ready.map((h) => build(h, null)),
      ...queued.map((h, i) => build(h, i + 1)),
      ...closed.map((h) => build(h, null)),
    ];
  });

  protected badge(line: QueueLine): string {
    if (line.position !== null) return 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400';
    if (line.hold.status === 'disponivel')
      return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500';
    return 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400';
  }
}
