import { Signal, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { activeLang } from './lang';

/**
 * Resolve a chave de plural no formato dos arquivos de tradução
 * (`base_one` / `base_other`), usando as mesmas regras de plural do CLDR que o
 * i18next aplica na referência React. Só existem as categorias `one` e `other`
 * nos três idiomas, então qualquer outra categoria cai em `other`.
 */
export function pluralKey(base: string, count: number, lang: string): string {
  let category = 'other';
  try {
    category = new Intl.PluralRules(lang).select(count);
  } catch {
    category = count === 1 ? 'one' : 'other';
  }
  return `${base}_${category === 'one' ? 'one' : 'other'}`;
}

/**
 * Helper para usar em campos de componente (contexto de injeção):
 * `protected pl = usePlural();` → `pl('common.bidsCount', n) | transloco: { count: n }`.
 *
 * Fecha sobre o sinal de idioma ativo, então trocar de idioma recalcula a
 * categoria de plural junto com o texto.
 */
export function usePlural(lang?: Signal<string>): (base: string, count: number) => string {
  const active = lang ?? activeLang();
  return (base: string, count: number) => pluralKey(base, count, active());
}

/** Idioma ativo (leitura pontual), para helpers de `Intl` fora de template. */
export function useLang(): () => string {
  const transloco = inject(TranslocoService);
  return () => transloco.getActiveLang();
}
