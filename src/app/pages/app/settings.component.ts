import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { LANGUAGES } from '@app/core/transloco-loader';
import { AuthService } from '@app/core/services/auth.service';
import { LibraryService } from '@app/core/services/library.service';
import { UiService } from '@app/core/services/ui.service';
import { lbImage } from '@app/core/data/mock';
import { activeLang } from '@app/lib/lang';
import type { ProfileTerm, ReaderProfile, Rules } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';

const PROFILES: ReaderProfile[] = ['aluno', 'professor', 'comunidade'];
const TERM_KEYS = ['days', 'maxItems', 'maxRenewals'] as const;

type TermKey = (typeof TERM_KEYS)[number];

const CONTROL = 'focus-ring h-11 w-full rounded-lg border border-themed bg-transparent px-3.5 text-sm text-body';

function cloneRules(rules: Rules): Rules {
  return {
    term: {
      aluno: { ...rules.term.aluno },
      professor: { ...rules.term.professor },
      comunidade: { ...rules.term.comunidade },
    },
    finePerDay: rules.finePerDay,
    fineExempt: [...rules.fineExempt],
    holdValidDays: rules.holdValidDays,
  };
}

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    SwitchToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('settings.title')"
        [subtitle]="t('settings.subtitle')"
        [crumbs]="[{ label: t('appNav.dashboard'), href: '/app' }, { label: t('settings.title') }]"
      />

      <div class="surface-card rounded-2xl border p-5">
        <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
          @switch (tab()) {
            <!-- ---- Perfil ---- -->
            @case (0) {
              <div class="max-w-2xl space-y-4">
                <div>
                  <h2 class="text-base font-semibold text-heading">{{ t('settings.profileTitle') }}</h2>
                  <p class="mt-0.5 text-sm text-muted">{{ t('settings.profileDesc') }}</p>
                </div>

                <div class="grid gap-4 sm:grid-cols-2">
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.name') }}</label>
                    <input name="name" [ngModel]="form().name" (ngModelChange)="patch({ name: $event })" [class]="control" />
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.email') }}</label>
                    <input
                      name="email"
                      type="email"
                      [ngModel]="form().email"
                      (ngModelChange)="patch({ email: $event })"
                      [class]="control"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.role') }}</label>
                    <input name="role" [ngModel]="form().role" (ngModelChange)="patch({ role: $event })" [class]="control" />
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.organization') }}</label>
                    <input
                      name="organization"
                      [ngModel]="form().organization"
                      (ngModelChange)="patch({ organization: $event })"
                      [class]="control"
                    />
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.registration') }}</label>
                    <input
                      name="registration"
                      [ngModel]="form().registration"
                      (ngModelChange)="patch({ registration: $event })"
                      [class]="control"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  (click)="saveProfile()"
                  class="h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </div>
            }

            <!-- ---- Biblioteca ---- -->
            @case (1) {
              <div>
                <div class="mb-4">
                  <h2 class="text-base font-semibold text-heading">{{ t('settings.libraryTitle') }}</h2>
                  <p class="mt-0.5 text-sm text-muted">{{ t('settings.libraryDesc') }}</p>
                </div>

                <div class="grid gap-5 md:grid-cols-3">
                  @for (branch of store.branches(); track branch.id) {
                    <article class="overflow-hidden rounded-xl border border-themed">
                      <img [src]="branchImage(branch.coverSeed)" alt="" loading="lazy" class="h-28 w-full object-cover" />
                      <div class="p-4">
                        <h3 class="text-sm font-semibold text-heading">{{ branch.name }}</h3>
                        <p class="mt-1 text-xs text-muted">{{ branch.address }}</p>
                        <dl class="mt-3 space-y-1.5 border-t border-themed pt-3 text-xs">
                          <div class="flex justify-between gap-2">
                            <dt class="text-muted">{{ t('home.weekdays') }}</dt>
                            <dd class="font-medium text-heading">{{ branch.weekdays }}</dd>
                          </div>
                          <div class="flex justify-between gap-2">
                            <dt class="text-muted">{{ t('home.saturday') }}</dt>
                            <dd class="font-medium text-heading">{{ branch.saturday }}</dd>
                          </div>
                          <div class="flex justify-between gap-2">
                            <dt class="text-muted">{{ t('footer.help') }}</dt>
                            <dd class="font-medium text-heading">{{ branch.phone }}</dd>
                          </div>
                        </dl>
                      </div>
                    </article>
                  }
                </div>
              </div>
            }

            <!-- ---- Regras ---- -->
            @case (2) {
              <div class="space-y-6">
                <div>
                  <h2 class="text-base font-semibold text-heading">{{ t('settings.rulesTitle') }}</h2>
                  <p class="mt-0.5 max-w-2xl text-sm text-muted">{{ t('settings.rulesDesc') }}</p>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr class="border-b border-themed text-left text-xs uppercase tracking-wide text-muted">
                        <th class="py-2 pr-4 font-medium">{{ t('how.profileCol') }}</th>
                        <th class="py-2 pr-4 font-medium">{{ t('settings.termDays') }}</th>
                        <th class="py-2 pr-4 font-medium">{{ t('settings.maxItems') }}</th>
                        <th class="py-2 font-medium">{{ t('settings.maxRenewals') }}</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-themed">
                      @for (profile of profiles; track profile) {
                        <tr>
                          <td class="py-3 pr-4 font-medium text-heading">{{ t('profile.' + profile) }}</td>
                          @for (key of termKeys; track key) {
                            <td class="py-3 pr-4">
                              <input
                                type="number"
                                min="0"
                                [name]="profile + '-' + key"
                                [ngModel]="draft().term[profile][key]"
                                (ngModelChange)="setTerm(profile, key, +$event)"
                                class="focus-ring h-10 w-24 rounded-lg border border-themed bg-transparent px-3 text-sm text-body"
                              />
                            </td>
                          }
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <div class="grid max-w-2xl gap-4 border-t border-themed pt-5 sm:grid-cols-2">
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.finePerDay') }}</label>
                    <input
                      name="finePerDay"
                      type="number"
                      [ngModel]="draft().finePerDay"
                      (ngModelChange)="patchRules({ finePerDay: +$event })"
                      [class]="control"
                    />
                    <p class="text-xs text-muted">{{ t('how.fineDesc') }}</p>
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-sm font-medium text-heading">{{ t('settings.holdValidDays') }}</label>
                    <input
                      name="holdValidDays"
                      type="number"
                      [ngModel]="draft().holdValidDays"
                      (ngModelChange)="patchRules({ holdValidDays: +$event })"
                      [class]="control"
                    />
                    <p class="text-xs text-muted">{{ t('how.holdTitle') }}</p>
                  </div>
                </div>

                <div>
                  <p class="mb-2 text-sm font-medium text-heading">{{ t('settings.fineExempt') }}</p>
                  <div class="flex flex-wrap gap-3">
                    @for (profile of profiles; track profile) {
                      <label
                        [class]="
                          'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ' +
                          (isExempt(profile) ? 'border-brand-500 bg-brand-25 dark:bg-brand-500/10' : 'border-themed')
                        "
                      >
                        <input
                          type="checkbox"
                          [checked]="isExempt(profile)"
                          (change)="toggleExempt(profile, $any($event.target).checked)"
                          class="h-4 w-4 rounded border-themed accent-brand-500"
                        />
                        {{ t('profile.' + profile) }}
                      </label>
                    }
                  </div>
                </div>

                <button
                  type="button"
                  (click)="saveRules()"
                  class="h-11 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </div>
            }

            <!-- ---- Aparência ---- -->
            @default {
              <div class="max-w-2xl space-y-6">
                <div>
                  <h2 class="text-base font-semibold text-heading">{{ t('settings.appearanceTitle') }}</h2>
                </div>

                <div class="flex items-center justify-between gap-4 rounded-xl border border-themed p-4">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-heading">{{ t('settings.darkMode') }}</p>
                    <p class="mt-0.5 text-xs text-muted">{{ t('settings.darkModeDesc') }}</p>
                  </div>
                  <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
                </div>

                <div class="space-y-1.5">
                  <label class="block text-sm font-medium text-heading">{{ t('settings.language') }}</label>
                  <div class="flex flex-wrap gap-2">
                    @for (language of languages; track language.code) {
                      <button
                        type="button"
                        (click)="setLanguage(language.code)"
                        [class]="
                          'flex h-11 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ' +
                          (lang() === language.code
                            ? 'border-brand-500 bg-brand-25 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400'
                            : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
                        "
                      >
                        <span aria-hidden="true">{{ language.flag }}</span>
                        {{ language.label }}
                      </button>
                    }
                  </div>
                </div>

                <div class="rounded-xl border border-dashed border-themed p-4">
                  <p class="flex items-center gap-2 text-sm font-medium text-heading">
                    <app-icon name="refresh-cw" [size]="16" class="text-brand-500" />
                    {{ t('settings.dataTitle') }}
                  </p>
                  <p class="mt-1 text-xs text-muted">{{ t('settings.dataDesc') }}</p>
                  <button
                    type="button"
                    (click)="resetData()"
                    class="mt-3 h-10 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    {{ t('common.reset') }}
                  </button>
                </div>
              </div>
            }
          }
        </app-tabs>
      </div>
    </div>
  `,
})
export class SettingsPageComponent {
  protected store = inject(LibraryService);
  protected ui = inject(UiService);
  private auth = inject(AuthService);
  private transloco = inject(TranslocoService);
  protected lang = activeLang();

  protected control = CONTROL;
  protected profiles = PROFILES;
  protected termKeys = TERM_KEYS;
  protected languages = LANGUAGES;
  protected tab = signal(0);

  protected form = signal({
    name: this.auth.user()?.name ?? '',
    email: this.auth.user()?.email ?? '',
    role: this.auth.user()?.role ?? '',
    organization: this.auth.user()?.organization ?? '',
    registration: this.auth.user()?.registration ?? '',
  });

  protected draft = signal<Rules>(cloneRules(this.store.rules()));

  protected tabs = computed<TabItem[]>(() => [
    { label: this.transloco.translate('settings.tabProfile'), icon: 'user' },
    { label: this.transloco.translate('settings.tabLibrary'), icon: 'library' },
    { label: this.transloco.translate('settings.tabRules'), icon: 'shield' },
    { label: this.transloco.translate('settings.tabAppearance'), icon: 'palette' },
  ]);

  constructor() {
    usePageTitle('settings.title');
  }

  protected branchImage(seed: string) {
    return lbImage(seed, 480, 240);
  }

  protected patch(patch: Partial<ReturnType<typeof this.form>>) {
    this.form.update((prev) => ({ ...prev, ...patch }));
  }

  protected patchRules(patch: Partial<Rules>) {
    this.draft.update((prev) => ({ ...prev, ...patch }));
  }

  protected setTerm(profile: ReaderProfile, key: TermKey, value: number) {
    this.draft.update((prev) => ({
      ...prev,
      term: { ...prev.term, [profile]: { ...prev.term[profile], [key]: value } as ProfileTerm },
    }));
  }

  protected isExempt(profile: ReaderProfile) {
    return this.draft().fineExempt.includes(profile);
  }

  protected toggleExempt(profile: ReaderProfile, checked: boolean) {
    this.draft.update((prev) => ({
      ...prev,
      fineExempt: checked
        ? [...prev.fineExempt, profile]
        : prev.fineExempt.filter((p) => p !== profile),
    }));
  }

  protected saveProfile() {
    this.auth.updateProfile(this.form());
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  protected saveRules() {
    this.store.updateRules(this.draft());
    this.ui.notifySuccess(this.transloco.translate('settings.rulesSaved'));
  }

  protected setLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  protected resetData() {
    this.store.reset();
    this.ui.notifySuccess(this.transloco.translate('settings.resetDone'));
  }
}
