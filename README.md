# Library / Angular

[Leia em português](./README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

A public library with both of its sides, built with Angular 19, TypeScript and Tailwind CSS v4: the catalogue where a reader searches the collection and the desk where the librarian runs circulation. Readers get search by title, author or ISBN with subject, language, year and availability filters, a work page listing every physical copy with its accession number and condition, a hold button that joins the queue, and a shelf view with loans, due dates, queue positions and open fines. The librarian gets lending that applies the borrower's own term, returns that compute the fine and move the queue along, renewals that get refused when someone is waiting, CRUD for works, copies and readers, and reports on circulation. Availability is derived from the count of free copies rather than a stored flag, and a fine is never stored with a value — it is computed at the date you ask, with the arithmetic shown line by line. Sixty works, a hundred and forty copies, forty-five readers and two hundred and twenty loans ship as seed data, persisted to `localStorage`, so nothing needs a backend.

Live preview: https://template.dev.br/preview/library-angular/

## Pages included

15 screens, covering the public site and the authenticated area:

- Home: featured search, new arrivals, most borrowed, subject collections, opening hours and branches
- Catalogue: search by title, author or ISBN with subject, language, year and "available only" filters, plus sorting and a grid/list switch
- Work: record, synopsis, subjects, the list of copies with accession number and condition, a hold button and related works
- My shelf: active loans with due date and delay, holds with the queue position, history and open fines
- How it works: terms per reader profile, renewal rules, the fine table and an FAQ accordion
- Login and Register: standalone auth screens
- Overview: loans today, returns, overdue items, open fines, a circulation-per-day chart, most borrowed works and critical delays
- Circulation: three tabs — Lend (reader → copy → applies the profile's term), Return (computes the fine and promotes the queue) and Renew (refused when there is a queue)
- Collection: CRUD for works — ISBN, title, authors, publisher, year, subjects, language and replacement value
- Work admin: three tabs — Record, Copies (accession number, condition, write-off) and circulation History
- Readers: CRUD with profile, status (active/suspended), items in hand and debt
- Holds: the queue per work, with position, pick-up window and expiry
- Fines: open, paid and waived, each with the arithmetic behind it and a settle action
- Reports: circulation by month, by subject and by profile; average delay; idle collection
- Settings: profile, library, rules (terms, fine per day, hold validity), theme and language

Plus a 404 page.

## What makes it a library rather than a generic admin

- **Work × copy.** The work (ISBN) is the bibliographic record; the copy is the physical object, with its own accession number and condition — in the collection, on loan, in maintenance, lost. Availability is derived from the count of free copies, never from a stored field.
- **Term per reader profile.** Student 7 days / 2 renewals, faculty 21 / 4, community 14 / 1. The term and the item limit come from the profile, and the screen says which rule applied — before you confirm, not after.
- **Renewals blocked by a hold.** If the work has a queue, the renewal is refused and says how many readers are waiting. Classic library rule, and the kind of thing a generic admin does not have.
- **Derived fine.** `days late × rate`, capped at the work's replacement value, waived for exempt profiles. Computed on the spot, with the arithmetic line by line, never stored.
- **Hold queue with an expiry.** When a copy comes back the first hold in line becomes "ready for pick-up" for N days; once expired it hands over to the next and is marked "not collected". A pure function of the date it receives, so the result never depends on the clock.

## Tech stack

- Angular 19 with standalone components and signals
- Tailwind CSS v4 compiled by the Tailwind CLI into `src/styles.tw.css`
- `@angular/service-worker` for the installable PWA
- Angular Router with lazy `loadComponent` and a `CanActivateFn` guard
- Transloco 8 for translations (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- `@tanstack/angular-table` for sortable, filterable tables
- Reactive Forms for the CRUD dialogs
- RxJS 7.8

## Requirements

- Node.js 18 or newer
- npm

## Getting started

```bash
npm install
npm start
```

The `start` script builds the Tailwind stylesheet and then runs `ng serve`. Authentication is simulated in a signal-based service, so no backend is needed. Demo credentials:

- `bibliotecario@acervo.com` / `demo123`

Any non-empty email and password logs in; the pair above is the account suggested on the login screen and the one the seed data belongs to.

## Build for production

```bash
npm run build
```

Builds the stylesheet and then the Angular bundle into `dist/browser/`.

## Project structure

```
src/
├── app/
│   ├── components/{app,layout,lb,ui}/
│   ├── core/              data (types, mock, query), services, guards, page-title
│   ├── lib/               format, i18n plurals, active language
│   ├── pages/{public,app}/
│   └── app.routes.ts
├── assets/i18n/           en.json, es.json, pt-BR.json
└── styles.css             Tailwind entry (compiled to styles.tw.css)
```

The business rules live in `src/app/core/data/query.ts` as pure functions — `dueDateFor`, `availableCopies`, `canRenew`, `fineFor`, `holdQueue`, `promoteHold` — and every screen reads from them. `LibraryService` only stores facts.

## Theming and customization

Tailwind CSS v4 is configured in CSS, not in a JavaScript config file. The stylesheet imports Tailwind, declares the dark variant and defines the design tokens inside `@theme`: the Outfit font family, extra breakpoints and the brand colour ramp (`--color-brand-25` through `--color-brand-950`). Semantic surface tokens use the `--tx-` prefix. Dark mode is a class on the root element, toggled at runtime and persisted. Subject colours and icons are data, so adding a subject is a data change rather than a template change.

Because the Angular compiler does not expose inline component templates to the PostCSS pipeline, the stylesheet is precompiled by `@tailwindcss/cli`: `src/styles.css` declares `@source "./app/**/*.{html,ts}"` and the `tailwind:build` script emits `src/styles.tw.css`, which is what `angular.json` loads. The `build` and `start` scripts run it for you.

## Internationalization

Three locales ship with the template: English, Spanish and Brazilian Portuguese. The browser language is detected on first load and the header switcher persists the choice. Plurals use the CLDR rules of the active language, so counts read correctly in all three. Dates, currency and durations are formatted per locale.

## The same system in other stacks

The same system exists in five stacks, all sharing the screens and the visual identity, and all of them are free:

- React 19: https://github.com/danilo62x/library-react
- Vue 3.5: https://github.com/danilo62x/library-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/library-laravel
- Static HTML: https://github.com/danilo62x/library-html

The full catalog of free and paid templates is at https://template.dev.br

## Support this project

This template is free and MIT licensed. If it saves you time, you can support the work with a donation at https://template.dev.br/doar?template=library-angular

## License

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
