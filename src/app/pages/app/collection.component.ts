import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LibraryService } from '@app/core/services/library.service';
import { UiService } from '@app/core/services/ui.service';
import { availabilityOf, searchWorks, subjectById } from '@app/core/data/query';
import { formatCurrency, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { AvailabilityInfo, Subject, Work } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { FormFieldComponent } from '@app/components/ui/form-field.component';
import { AvailabilityPillComponent } from '@app/components/lb/availability-pill.component';

const PAGE_SIZE = 12;

interface Row {
  work: Work;
  info: AvailabilityInfo;
  authors: string;
  subjects: Subject[];
  copiesLabel: string;
  valueLabel: string;
}

@Component({
  selector: 'app-collection-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    IconComponent,
    ModalComponent,
    PaginationComponent,
    EmptyStateComponent,
    FormFieldComponent,
    AvailabilityPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('collection.title')"
        [subtitle]="t('collection.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('collection.title') }]"
      >
        <button
          type="button"
          (click)="openNew()"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="17" />
          {{ t('collection.newWork') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="term()"
        (searchChange)="setTerm($event)"
        [searchPlaceholder]="t('catalog.placeholder')"
      >
        <app-filter-select [value]="subjectId()" (valueChange)="setSubject($event)">
          <option value="">{{ t('catalog.anySubject') }}</option>
          @for (subject of store.subjects(); track subject.id) {
            <option [value]="subject.id">{{ subject.name }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      <div class="surface-card overflow-hidden rounded-2xl border">
        @if (rows().length === 0) {
          <app-empty-state icon="book" [title]="t('catalog.empty')" [description]="t('catalog.emptyDesc')" />
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full min-w-[880px] text-sm">
              <thead>
                <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('collection.colTitle') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('collection.colSubjects') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('collection.colYear') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('collection.colCopies') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('collection.colAvailable') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('collection.colValue') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-themed">
                @for (row of rows(); track row.work.id) {
                  <tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td class="px-5 py-3">
                      <a
                        [routerLink]="['/app/obra', row.work.id]"
                        class="block max-w-xs truncate font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {{ row.work.title }}
                      </a>
                      <p class="max-w-xs truncate text-xs text-muted">{{ row.authors }}</p>
                      <p class="font-mono text-[11px] text-muted">{{ row.work.isbn }}</p>
                    </td>
                    <td class="px-5 py-3">
                      <div class="flex flex-wrap gap-1">
                        @for (subject of row.subjects; track subject.id) {
                          <span
                            class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                            [style.backgroundColor]="subject.color + '1f'"
                            [style.color]="subject.color"
                          >
                            {{ subject.name }}
                          </span>
                        }
                      </div>
                    </td>
                    <td class="px-5 py-3 text-body">{{ row.work.year }}</td>
                    <td class="px-5 py-3 text-body tabular-nums">{{ row.copiesLabel }}</td>
                    <td class="px-5 py-3"><lb-availability-pill [info]="row.info" size="sm" /></td>
                    <td class="px-5 py-3 text-body tabular-nums">{{ row.valueLabel }}</td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        <a
                          [routerLink]="['/app/obra', row.work.id]"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                          [title]="t('common.details')"
                        >
                          <app-icon name="eye" [size]="16" />
                        </a>
                        <button
                          type="button"
                          (click)="openEdit(row.work)"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-gray-800"
                          [title]="t('common.edit')"
                        >
                          <app-icon name="edit" [size]="16" />
                        </button>
                        <button
                          type="button"
                          (click)="handleRemove(row.work)"
                          class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-error-50 hover:text-error-500 dark:hover:bg-error-500/10"
                          [title]="t('common.remove')"
                        >
                          <app-icon name="trash" [size]="16" />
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

      <app-modal
        [open]="modalOpen()"
        (closed)="modalOpen.set(false)"
        [title]="editing() ? t('collection.editWork') : t('collection.newWork')"
        size="xl"
      >
        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <app-form-field
              [control]="form.controls.title"
              name="title"
              [label]="t('collection.fields.title')"
              [errorText]="required('title')"
            />
            <app-form-field
              [control]="form.controls.subtitle"
              name="subtitle"
              [label]="t('collection.fields.subtitle')"
            />
            <app-form-field
              [control]="form.controls.isbn"
              name="isbn"
              [label]="t('collection.fields.isbn')"
              [errorText]="required('isbn')"
            />
            <app-form-field
              [control]="form.controls.authors"
              name="authors"
              [label]="t('collection.fields.authors')"
              [errorText]="required('authors')"
            />
            <app-form-field
              [control]="form.controls.publisher"
              name="publisher"
              [label]="t('collection.fields.publisher')"
            />
            <app-form-field
              [control]="form.controls.edition"
              name="edition"
              [label]="t('collection.fields.edition')"
            />
            <app-form-field
              [control]="form.controls.year"
              name="year"
              type="number"
              [label]="t('collection.fields.year')"
              [errorText]="required('year')"
            />
            <app-form-field
              [control]="form.controls.pages"
              name="pages"
              type="number"
              [label]="t('collection.fields.pages')"
              [errorText]="required('pages')"
            />
            <app-form-field
              [control]="form.controls.language"
              name="language"
              control-type="select"
              [label]="t('collection.fields.language')"
            >
              <option value="pt-BR">pt-BR</option>
              <option value="en">en</option>
              <option value="es">es</option>
            </app-form-field>
            <app-form-field
              [control]="form.controls.subjectId"
              name="subjectId"
              control-type="select"
              [label]="t('collection.fields.subjects')"
            >
              @for (subject of store.subjects(); track subject.id) {
                <option [value]="subject.id">{{ subject.name }}</option>
              }
            </app-form-field>
            <app-form-field
              [control]="form.controls.replacementValue"
              name="replacementValue"
              type="number"
              [label]="t('collection.fields.replacementValue')"
              [hint]="t('work.replacementHint')"
              [errorText]="required('replacementValue')"
            />
          </div>

          <app-form-field
            [control]="form.controls.synopsis"
            name="synopsis"
            control-type="textarea"
            [rows]="4"
            [label]="t('collection.fields.synopsis')"
          />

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
export class CollectionPageComponent {
  protected store = inject(LibraryService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private fb = inject(FormBuilder);
  private lang = activeLang();

  protected term = signal('');
  protected subjectId = signal('');
  protected page = signal(1);
  protected editing = signal<Work | null>(null);
  protected modalOpen = signal(false);

  // Formik → Reactive Forms: as mesmas regras do schema Yup da referência.
  protected form = this.fb.nonNullable.group({
    isbn: ['', Validators.required],
    title: ['', Validators.required],
    subtitle: [''],
    authors: ['', Validators.required],
    publisher: [''],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1400), Validators.max(2100)]],
    edition: ['1ª edição'],
    language: ['pt-BR'],
    pages: [200, [Validators.required, Validators.min(1)]],
    synopsis: [''],
    subjectId: [1, Validators.required],
    replacementValue: [80, [Validators.required, Validators.min(0)]],
  });

  private filtered = computed(() => {
    let list = searchWorks(this.store.works(), this.term());
    const subject = this.subjectId();
    if (subject) list = list.filter((w) => w.subjectIds.includes(Number(subject)));
    return [...list].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));

  protected rows = computed<Row[]>(() => {
    const copies = this.store.copies();
    const loans = this.store.loans();
    const subjects = this.store.subjects();
    const lang = this.lang();

    return this.filtered()
      .slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE)
      .map((work) => {
        const info = availabilityOf(copies, loans, work.id);
        return {
          work,
          info,
          authors: work.authors.join(', '),
          subjects: work.subjectIds
            .map((id) => subjectById(subjects, id))
            .filter((s): s is Subject => Boolean(s)),
          copiesLabel: formatNumber(info.total, lang),
          valueLabel: formatCurrency(work.replacementValue, lang),
        };
      });
  });

  constructor() {
    usePageTitle('collection.title');
  }

  /** Mesma mensagem padrão do Yup na referência React. */
  protected required(field: string) {
    return `${field} is a required field`;
  }

  protected setTerm(value: string) {
    this.term.set(value);
    this.page.set(1);
  }

  protected setSubject(value: string) {
    this.subjectId.set(value);
    this.page.set(1);
  }

  protected openNew() {
    this.editing.set(null);
    this.form.reset({
      isbn: '',
      title: '',
      subtitle: '',
      authors: '',
      publisher: '',
      year: new Date().getFullYear(),
      edition: '1ª edição',
      language: 'pt-BR',
      pages: 200,
      synopsis: '',
      subjectId: this.store.subjects()[0]?.id ?? 1,
      replacementValue: 80,
    });
    this.modalOpen.set(true);
  }

  protected openEdit(work: Work) {
    this.editing.set(work);
    this.form.reset({
      isbn: work.isbn,
      title: work.title,
      subtitle: work.subtitle,
      authors: work.authors.join(', '),
      publisher: work.publisher,
      year: work.year,
      edition: work.edition,
      language: work.language,
      pages: work.pages,
      synopsis: work.synopsis,
      subjectId: work.subjectIds[0] ?? this.store.subjects()[0]?.id ?? 1,
      replacementValue: work.replacementValue,
    });
    this.modalOpen.set(true);
  }

  protected submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.store.saveWork({
      id: this.editing()?.id,
      isbn: v.isbn,
      title: v.title,
      subtitle: v.subtitle,
      authors: v.authors
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      publisher: v.publisher,
      year: Number(v.year),
      edition: v.edition,
      language: v.language,
      pages: Number(v.pages),
      synopsis: v.synopsis,
      subjectIds: [Number(v.subjectId)],
      replacementValue: Number(v.replacementValue),
    });
    this.modalOpen.set(false);
    this.ui.notifySuccess(this.transloco.translate('collection.saved'));
  }

  protected handleRemove(work: Work) {
    if (!window.confirm(this.transloco.translate('collection.removeConfirm'))) return;
    this.store.removeWork(work.id);
    this.ui.notifySuccess(this.transloco.translate('collection.removed'));
  }
}
