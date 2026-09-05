import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { activeLoansOfReader, copyById, holdsOfReader, readerDebt, workById } from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Copy, Hold, Loan, Reader, ReaderProfile, Work } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { StatusPillComponent } from '@app/components/lb/status-pill.component';
import { DueBadgeComponent } from '@app/components/lb/due-badge.component';

const PAGE_SIZE = 12;
const PROFILES: ReaderProfile[] = ['aluno', 'professor', 'comunidade'];

interface Row {
  reader: Reader;
  inHand: number;
  max: number;
  debt: number;
  debtLabel: string;
}

interface LoanLine {
  loan: Loan;
  copy?: Copy;
  work?: Work;
}

interface HoldLine {
  hold: Hold;
  work?: Work;
  createdAt: string;
}

@Component({
  selector: 'app-readers-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    IconComponent,
    AvatarComponent,
    DrawerComponent,
    ModalComponent,
    PaginationComponent,
    EmptyStateComponent,
    FormFieldComponent,
    StatusPillComponent,
    DueBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('readers.title')"
        [subtitle]="t('readers.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('readers.title') }]"
      >
        <button
          type="button"
          (click)="openNew()"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="user-plus" [size]="17" />
          {{ t('readers.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="term()"
        (searchChange)="setTerm($event)"
        [searchPlaceholder]="t('circulation.readerPlaceholder')"
      >
        <app-filter-select [value]="profile()" (valueChange)="setProfile($event)">
          <option value="">{{ t('readers.anyProfile') }}</option>
          @for (p of profiles; track p) {
            <option [value]="p">{{ t('profile.' + p) }}</option>
          }
        </app-filter-select>

        <label class="flex cursor-pointer items-center gap-2 text-sm text-body">
          <input
            type="checkbox"
            [ngModel]="onlySuspended()"
            (ngModelChange)="setOnlySuspended($event)"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('readers.onlySuspended') }}
        </label>
      </app-filter-bar>

      <div class="surface-card overflow-hidden rounded-2xl border">
        @if (rows().length === 0) {
          <app-empty-state icon="users" [title]="t('common.noResults')" />
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[820px] text-sm">
              <thead>
                <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('readers.colName') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('readers.colProfile') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('readers.colRegistration') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('readers.colInHand') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('readers.colDebt') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('readers.colStatus') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-themed">
                @for (row of rows(); track row.reader.id) {
                  <tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td class="px-5 py-3">
                      <button type="button" (click)="detail.set(row.reader)" class="flex items-center gap-3 text-left">
                        <app-avatar [src]="row.reader.avatar" [name]="row.reader.name" size="sm" />
                        <span class="min-w-0">
                          <span class="block truncate font-medium text-heading">{{ row.reader.name }}</span>
                          <span class="block truncate text-xs text-muted">{{ row.reader.email }}</span>
                        </span>
                      </button>
                    </td>
                    <td class="px-5 py-3">
                      <lb-status-pill kind="profile" [value]="row.reader.profile" size="sm" />
                    </td>
                    <td class="px-5 py-3 font-mono text-xs text-body">{{ row.reader.registration }}</td>
                    <td class="px-5 py-3 text-body tabular-nums">
                      {{ t('readers.inHandOf', { items: row.inHand, max: row.max }) }}
                    </td>
                    <td
                      [class]="
                        'px-5 py-3 tabular-nums ' +
                        (row.debt > 0 ? 'font-medium text-error-600 dark:text-error-500' : 'text-body')
                      "
                    >
                      {{ row.debtLabel }}
                    </td>
                    <td class="px-5 py-3">
                      <span
                        [class]="
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' +
                          (row.reader.active
                            ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                            : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500')
                        "
                      >
                        <span
                          [class]="'h-1.5 w-1.5 rounded-full ' + (row.reader.active ? 'bg-success-500' : 'bg-error-500')"
                        ></span>
                        {{ row.reader.active ? t('readers.active') : t('readers.suspended') }}
                      </span>
                    </td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          (click)="openEdit(row.reader)"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                          [title]="t('common.edit')"
                        >
                          <app-icon name="edit" [size]="16" />
                        </button>
                        <button
                          type="button"
                          (click)="store.toggleReaderActive(row.reader.id)"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                          [title]="row.reader.active ? t('readers.suspend') : t('readers.reactivate')"
                        >
                          <app-icon [name]="row.reader.active ? 'ban' : 'user-check'" [size]="16" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <div class="mt-6">
        <app-pagination [page]="page()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
      </div>

      <!-- ---- Ficha do leitor ---- -->
      <app-drawer
        [open]="detail() !== null"
        (closed)="detail.set(null)"
        [title]="t('readers.detailTitle')"
        [subtitle]="detail()?.name"
      >
        @if (detail(); as reader) {
          <div class="space-y-6">
            <div class="flex items-center gap-3">
              <app-avatar [src]="reader.avatar" [name]="reader.name" size="lg" />
              <div class="min-w-0">
                <p class="truncate text-base font-semibold text-heading">{{ reader.name }}</p>
                <p class="truncate text-sm text-muted">{{ reader.email }}</p>
                <div class="mt-1.5 flex flex-wrap gap-2">
                  <lb-status-pill kind="profile" [value]="reader.profile" size="sm" />
                  <span class="font-mono text-xs text-muted">{{ reader.registration }}</span>
                </div>
              </div>
            </div>

            <dl class="grid grid-cols-2 gap-4 rounded-xl border border-themed p-4 text-sm">
              <div>
                <dt class="text-xs uppercase tracking-wide text-muted">{{ t('readers.colInHand') }}</dt>
                <dd class="mt-1 font-medium text-heading">
                  {{
                    t('readers.inHandOf', {
                      items: detailLoans().length,
                      max: store.rules().term[reader.profile].maxItems,
                    })
                  }}
                </dd>
              </div>
              <div>
                <dt class="text-xs uppercase tracking-wide text-muted">{{ t('readers.colDebt') }}</dt>
                <dd
                  [class]="
                    'mt-1 font-medium ' +
                    (detailDebt() > 0 ? 'text-error-600 dark:text-error-500' : 'text-heading')
                  "
                >
                  {{ detailDebtLabel() }}
                </dd>
              </div>
            </dl>

            <section>
              <h3 class="mb-3 text-sm font-semibold text-heading">{{ t('readers.loansOf') }}</h3>
              @if (detailLoans().length === 0) {
                <p class="text-sm text-muted">{{ t('circulation.noActiveLoans') }}</p>
              } @else {
                <ul class="space-y-2">
                  @for (line of detailLoans(); track line.loan.id) {
                    <li class="flex items-center gap-3 rounded-lg border border-themed px-3 py-2">
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-sm font-medium text-heading">{{ line.work?.title ?? '—' }}</p>
                        <p class="truncate font-mono text-xs text-muted">{{ line.copy?.tombo }}</p>
                      </div>
                      <lb-due-badge [loan]="line.loan" [now]="now()" size="sm" />
                    </li>
                  }
                </ul>
              }
            </section>

            <section>
              <h3 class="mb-3 text-sm font-semibold text-heading">{{ t('readers.holdsOf') }}</h3>
              @if (detailHolds().length === 0) {
                <p class="text-sm text-muted">{{ t('shelf.holdsEmpty') }}</p>
              } @else {
                <ul class="space-y-2">
                  @for (line of detailHolds(); track line.hold.id) {
                    <li class="flex items-center gap-3 rounded-lg border border-themed px-3 py-2">
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-sm font-medium text-heading">{{ line.work?.title ?? '—' }}</p>
                        <p class="truncate text-xs text-muted">
                          {{ t('holds.createdAt') }} {{ line.createdAt }}
                        </p>
                      </div>
                      <lb-status-pill kind="hold" [value]="line.hold.status" size="sm" />
                    </li>
                  }
                </ul>
              }
            </section>
          </div>
        }
      </app-drawer>

      <!-- ---- Formulário ---- -->
      <app-modal
        [open]="modalOpen()"
        (closed)="modalOpen.set(false)"
        [title]="editing() ? t('readers.edit') : t('readers.new')"
        size="lg"
      >
        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <app-form-field
              [control]="form.controls.name"
              name="name"
              [label]="t('readers.fields.name')"
              [errorText]="required('name')"
            />
            <app-form-field
              [control]="form.controls.email"
              name="email"
              type="email"
              [label]="t('readers.fields.email')"
              [errorText]="required('email')"
            />
            <app-form-field
              [control]="form.controls.document"
              name="document"
              [label]="t('readers.fields.document')"
            />
            <app-form-field
              [control]="form.controls.registration"
              name="registration"
              [label]="t('readers.fields.registration')"
            />
            <app-form-field
              [control]="form.controls.profile"
              name="profile"
              control-type="select"
              [label]="t('readers.fields.profile')"
              [hint]="t('how.termsDesc')"
            >
              @for (p of profiles; track p) {
                <option [value]="p">
                  {{ t('profile.' + p) }} —
                  {{ t(pl('common.daysCount', days(p)), { count: days(p) }) }}
                </option>
              }
            </app-form-field>
          </div>

          <div class="flex justify-end gap-2 border-t border-themed pt-4">
            <button
              type="button"
              (click)="modalOpen.set(false)"
              class="h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="submit"
              class="h-10 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </form>
      </app-modal>
    </div>
  `,
})
export class ReadersPageComponent {
  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private fb = inject(FormBuilder);
  private lang = activeLang();
  protected now = inject(NowService).attach();
  protected pl = usePlural(this.lang);

  protected profiles = PROFILES;
  protected term = signal('');
  protected profile = signal('');
  protected onlySuspended = signal(false);
  protected page = signal(1);
  protected detail = signal<Reader | null>(null);
  protected editing = signal<Reader | null>(null);
  protected modalOpen = signal(false);

  protected form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    document: [''],
    profile: ['comunidade' as ReaderProfile],
    registration: [''],
  });

  private filtered = computed(() => {
    const q = this.term().trim().toLowerCase();
    const profile = this.profile();
    const onlySuspended = this.onlySuspended();
    return this.store.readers().filter((reader) => {
      if (profile && reader.profile !== profile) return false;
      if (onlySuspended && reader.active) return false;
      if (!q) return true;
      return (
        reader.name.toLowerCase().includes(q) ||
        reader.email.toLowerCase().includes(q) ||
        reader.registration.toLowerCase().includes(q)
      );
    });
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));

  protected rows = computed<Row[]>(() => {
    const loans = this.store.loans();
    const rules = this.store.rules();
    const lang = this.lang();
    const now = this.now();

    return this.filtered()
      .slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE)
      .map((reader) => {
        const debt = readerDebt(
          loans,
          this.store.copies(),
          this.store.works(),
          this.store.readers(),
          this.store.fines(),
          rules,
          reader.id,
          now
        );
        return {
          reader,
          inHand: activeLoansOfReader(loans, reader.id).length,
          max: rules.term[reader.profile].maxItems,
          debt,
          debtLabel: formatCurrency(debt, lang),
        };
      });
  });

  protected detailLoans = computed<LoanLine[]>(() => {
    const reader = this.detail();
    if (!reader) return [];
    const copies = this.store.copies();
    const works = this.store.works();
    return activeLoansOfReader(this.store.loans(), reader.id).map((loan) => {
      const copy = copyById(copies, loan.copyId);
      return { loan, copy, work: copy ? workById(works, copy.workId) : undefined };
    });
  });

  protected detailHolds = computed<HoldLine[]>(() => {
    const reader = this.detail();
    if (!reader) return [];
    const works = this.store.works();
    const lang = this.lang();
    return holdsOfReader(this.store.holds(), reader.id)
      .filter((h) => h.status === 'fila' || h.status === 'disponivel')
      .map((hold) => ({
        hold,
        work: workById(works, hold.workId),
        createdAt: formatDate(hold.createdAt, lang),
      }));
  });

  protected detailDebt = computed(() => {
    const reader = this.detail();
    if (!reader) return 0;
    return readerDebt(
      this.store.loans(),
      this.store.copies(),
      this.store.works(),
      this.store.readers(),
      this.store.fines(),
      this.store.rules(),
      reader.id,
      this.now()
    );
  });

  protected detailDebtLabel = computed(() => formatCurrency(this.detailDebt(), this.lang()));

  constructor() {
    usePageTitle('readers.title');
  }

  /** Mesma mensagem padrão do Yup na referência React. */
  protected required(field: string) {
    return `${field} is a required field`;
  }

  protected days(profile: ReaderProfile) {
    return this.store.rules().term[profile].days;
  }

  protected setTerm(value: string) {
    this.term.set(value);
    this.page.set(1);
  }

  protected setProfile(value: string) {
    this.profile.set(value);
    this.page.set(1);
  }

  protected setOnlySuspended(value: boolean) {
    this.onlySuspended.set(value);
    this.page.set(1);
  }

  protected openNew() {
    this.editing.set(null);
    this.form.reset({ name: '', email: '', document: '', profile: 'comunidade', registration: '' });
    this.modalOpen.set(true);
  }

  protected openEdit(reader: Reader) {
    this.editing.set(reader);
    this.form.reset({
      name: reader.name,
      email: reader.email,
      document: reader.document,
      profile: reader.profile,
      registration: reader.registration,
    });
    this.modalOpen.set(true);
  }

  protected submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.saveReader({ id: this.editing()?.id, ...this.form.getRawValue() });
    this.modalOpen.set(false);
    this.ui.notifySuccess(this.transloco.translate('readers.saved'));
  }
}
