import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { fineRows, openFineTotal, type FineRow } from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { FineStatus } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { FineMemoComponent } from '@app/components/lb/fine-memo.component';
import { StatusPillComponent } from '@app/components/lb/status-pill.component';

const TAB_STATUS: FineStatus[] = ['aberta', 'paga', 'isenta'];
const TAB_LABELS = ['fines.tabOpen', 'fines.tabPaid', 'fines.tabWaived'];
const TAB_ICONS = ['banknote', 'check-circle', 'shield-check'];

@Component({
  selector: 'app-fines-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    AvatarComponent,
    DrawerComponent,
    ModalComponent,
    EmptyStateComponent,
    FineMemoComponent,
    StatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('fines.title')"
        [subtitle]="t('fines.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('fines.title') }]"
      >
        <div class="rounded-xl border border-themed px-4 py-2 text-right">
          <p class="text-xs text-muted">{{ t('fines.total') }}</p>
          <p class="text-lg font-bold text-error-600 tabular-nums dark:text-error-500">{{ totalLabel() }}</p>
        </div>
      </app-page-header>

      <div class="surface-card rounded-2xl border p-5">
        <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
          @if (visible().length === 0) {
            <app-empty-state icon="banknote" [title]="t('fines.empty')" />
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full min-w-[760px] text-sm">
                <thead>
                  <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                    <th class="py-3 pr-4 font-medium">{{ t('fines.colReader') }}</th>
                    <th class="py-3 pr-4 font-medium">{{ t('fines.colWork') }}</th>
                    <th class="py-3 pr-4 font-medium">{{ t('due.dueAt') }}</th>
                    <th class="py-3 pr-4 font-medium">{{ t('fines.colLate') }}</th>
                    <th class="py-3 pr-4 font-medium">{{ t('fines.colAmount') }}</th>
                    <th class="py-3 pr-4 font-medium">{{ t('fines.colStatus') }}</th>
                    <th class="py-3 text-right font-medium">{{ t('common.actions') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-themed">
                  @for (row of visible(); track row.fine.id) {
                    <tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td class="py-3 pr-4">
                        <button
                          type="button"
                          (click)="detailId.set(row.fine.id)"
                          class="flex items-center gap-3 text-left"
                        >
                          <app-avatar [src]="row.reader.avatar" [name]="row.reader.name" size="sm" />
                          <span class="min-w-0">
                            <span class="block truncate font-medium text-heading">{{ row.reader.name }}</span>
                            <span class="block truncate text-xs text-muted">
                              {{ t('profile.' + row.reader.profile) }}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td class="py-3 pr-4">
                        <span class="block max-w-xs truncate text-body">{{ row.work.title }}</span>
                        <span class="block font-mono text-[11px] text-muted">{{ row.copy.tombo }}</span>
                      </td>
                      <td class="py-3 pr-4 text-body">{{ date(row.loan.dueAt) }}</td>
                      <td class="py-3 pr-4 text-body tabular-nums">
                        {{
                          t(pl('common.daysCount', row.breakdown.lateDays), { count: row.breakdown.lateDays })
                        }}
                      </td>
                      <td class="py-3 pr-4">
                        <span
                          [class]="
                            'font-semibold tabular-nums ' +
                            (row.breakdown.amount > 0 ? 'text-error-600 dark:text-error-500' : 'text-success-600')
                          "
                        >
                          {{ money(row.breakdown.amount) }}
                        </span>
                        @if (row.breakdown.capApplied) {
                          <span
                            class="ml-1.5 rounded-full bg-warning-50 px-1.5 py-0.5 text-[10px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
                          >
                            {{ t('fines.memo.cap') }}
                          </span>
                        }
                      </td>
                      <td class="py-3 pr-4">
                        <lb-status-pill kind="fine" [value]="row.fine.status" size="sm" />
                      </td>
                      <td class="py-3">
                        <div class="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            (click)="detailId.set(row.fine.id)"
                            class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                            [title]="t('fines.memoTitle')"
                          >
                            <app-icon name="calculator" [size]="16" />
                          </button>
                          @if (row.fine.status === 'aberta') {
                            <button
                              type="button"
                              (click)="settle(row.fine.id)"
                              class="flex h-8 items-center gap-1.5 rounded-lg border border-themed px-2.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                            >
                              <app-icon name="check" [size]="14" />
                              {{ t('fines.settle') }}
                            </button>
                            <button
                              type="button"
                              (click)="askWaive(row.fine.id)"
                              class="flex h-8 items-center rounded-lg border border-themed px-2.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                            >
                              {{ t('fines.waive') }}
                            </button>
                          } @else {
                            <button
                              type="button"
                              (click)="reopen(row.fine.id)"
                              class="flex h-8 items-center rounded-lg border border-themed px-2.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                            >
                              {{ t('fines.reopen') }}
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </app-tabs>
      </div>

      <!-- ---- Memória do cálculo ---- -->
      <app-drawer
        [open]="detail() !== undefined"
        (closed)="detailId.set(null)"
        [title]="t('fines.memoTitle')"
        [subtitle]="detail()?.work?.title"
      >
        @if (detail(); as detail) {
          <div class="space-y-5">
            <div class="flex items-center gap-3">
              <app-avatar [src]="detail.reader.avatar" [name]="detail.reader.name" size="md" />
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-heading">{{ detail.reader.name }}</p>
                <p class="truncate text-xs text-muted">
                  <span class="font-mono">{{ detail.copy.tombo }}</span> · {{ t('due.dueAt') }}
                  {{ date(detail.loan.dueAt) }}
                </p>
              </div>
              <lb-status-pill kind="fine" [value]="detail.fine.status" size="sm" />
            </div>

            <lb-fine-memo [breakdown]="detail.breakdown" [growing]="detail.loan.returnedAt === null" />

            @if (detail.fine.waivedReason) {
              <div class="rounded-xl border border-themed p-4">
                <p class="text-xs uppercase tracking-wide text-muted">{{ t('fines.waiveReason') }}</p>
                <p class="mt-1 text-sm text-body">{{ detail.fine.waivedReason }}</p>
              </div>
            }

            @if (detail.fine.settledAt) {
              <p class="text-xs text-muted">
                {{ t('fineStatus.paga') }} · {{ date(detail.fine.settledAt) }}
              </p>
            }
          </div>
        }
      </app-drawer>

      <!-- ---- Isenção ---- -->
      <app-modal
        [open]="waiveId() !== null"
        (closed)="waiveId.set(null)"
        [title]="t('fines.waive')"
        [subtitle]="t('fines.waiveReasonHint')"
      >
        <div class="space-y-4">
          <div class="space-y-1.5">
            <label for="reason" class="block text-sm font-medium text-heading">
              {{ t('fines.waiveReason') }}
            </label>
            <textarea
              id="reason"
              name="reason"
              rows="3"
              [ngModel]="reason()"
              (ngModelChange)="reason.set($event)"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
            ></textarea>
          </div>
          <div class="flex justify-end gap-2 border-t border-themed pt-4">
            <button
              type="button"
              (click)="waiveId.set(null)"
              class="h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              (click)="confirmWaive()"
              class="h-10 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.confirm') }}
            </button>
          </div>
        </div>
      </app-modal>
    </div>
  `,
})
export class FinesPageComponent {
  private store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  // O valor da multa depende da data consultada: um "agora" só para a tela toda.
  private now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected tab = signal(0);
  protected detailId = signal<number | null>(null);
  protected waiveId = signal<number | null>(null);
  protected reason = signal('');

  protected rows = computed(() =>
    fineRows(
      this.store.fines(),
      this.store.loans(),
      this.store.copies(),
      this.store.works(),
      this.store.readers(),
      this.store.rules(),
      this.now()
    )
  );

  protected totalLabel = computed(() =>
    formatCurrency(
      openFineTotal(
        this.store.fines(),
        this.store.loans(),
        this.store.copies(),
        this.store.works(),
        this.store.readers(),
        this.store.rules(),
        this.now()
      ),
      this.lang()
    )
  );

  protected tabs = computed<TabItem[]>(() =>
    TAB_STATUS.map((status, i) => ({
      label: `${this.transloco.translate(TAB_LABELS[i])} (${
        this.rows().filter((r) => r.fine.status === status).length
      })`,
      icon: TAB_ICONS[i],
    }))
  );

  protected visible = computed<FineRow[]>(() =>
    this.rows()
      .filter((row) => row.fine.status === TAB_STATUS[this.tab()])
      .slice(0, 40)
  );

  protected detail = computed(() => {
    const id = this.detailId();
    return id === null ? undefined : this.rows().find((r) => r.fine.id === id);
  });

  constructor() {
    usePageTitle('fines.title');
  }

  protected date(iso: string) {
    return formatDate(iso, this.lang());
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }

  protected settle(id: number) {
    this.store.settleFine(id, 'paga', this.now());
    this.ui.notifySuccess(this.transloco.translate('fines.settled'));
  }

  protected reopen(id: number) {
    this.store.settleFine(id, 'aberta', this.now());
    this.ui.notifySuccess(this.transloco.translate('fines.reopened'));
  }

  protected askWaive(id: number) {
    this.waiveId.set(id);
    this.reason.set('');
  }

  protected confirmWaive() {
    const id = this.waiveId();
    if (id === null) return;
    this.store.settleFine(id, 'isenta', this.now(), this.reason());
    this.waiveId.set(null);
    this.ui.notifySuccess(this.transloco.translate('fines.waived'));
  }
}
