# Biblioteca / Angular

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Grátis](https://img.shields.io/badge/pre%C3%A7o-gr%C3%A1tis-brightgreen)

Uma biblioteca pública com os dois lados, feita em Angular 19, TypeScript e Tailwind CSS v4: o acervo onde o leitor busca e o balcão onde o bibliotecário conduz a circulação. Quem consulta encontra busca por título, autor ou ISBN com filtros de assunto, idioma, ano e disponibilidade, a ficha da obra com a lista de exemplares (número de tombo e situação de cada um), botão de reserva que entra na fila, e uma estante com empréstimos, prazos, posição na fila e multas em aberto. O bibliotecário tem empréstimo que aplica o prazo do perfil do leitor, devolução que calcula a multa e faz a fila andar, renovação recusada quando há reserva, CRUD de obras, exemplares e leitores, e relatórios de circulação. A disponibilidade sai da contagem de exemplares livres, não de um campo gravado, e a multa nunca é gravada com valor — é calculada na data consultada, com a memória do cálculo linha a linha. Sessenta obras, cento e quarenta exemplares, quarenta e cinco leitores e duzentos e vinte empréstimos vêm como dados de exemplo, persistidos em `localStorage`, sem backend nenhum.

Prévia ao vivo: https://template.dev.br/preview/library-angular/

## Telas incluídas

15 telas, cobrindo o site público e a área autenticada:

- Início: busca em destaque, novidades no acervo, mais emprestados, coleções em destaque, horário e unidades
- Acervo: busca por título, autor ou ISBN com filtros de assunto, idioma, ano e "só disponíveis", ordenação e alternância grade/lista
- Obra: ficha, sinopse, assuntos, lista de exemplares com tombo e situação, botão de reservar e obras relacionadas
- Minha estante: empréstimos ativos com prazo e atraso, reservas na fila com posição, histórico e multas em aberto
- Como funciona: prazos por perfil, regras de renovação, tabela de multa e FAQ em acordeão
- Login e Registro: telas de autenticação em layout próprio
- Visão geral: empréstimos hoje, devoluções, atrasados, multa em aberto, gráfico de circulação por dia, obras mais emprestadas e atrasos críticos
- Circulação: três abas — Emprestar (leitor → exemplar → aplica o prazo do perfil), Devolver (calcula a multa e promove a fila) e Renovar (recusa quando há reserva)
- Acervo (admin): CRUD de obras — ISBN, título, autores, editora, ano, assuntos, idioma e valor de reposição
- Obra (admin): três abas — Ficha, Exemplares (tombo, situação, baixa) e Histórico de circulação
- Leitores: CRUD com perfil, situação (ativo/suspenso), itens em mãos e débito
- Reservas: a fila por obra, com posição, prazo de retirada e expiração
- Multas: em aberto, pagas e isentas, cada uma com a memória do cálculo e a ação de baixa
- Relatórios: circulação por mês, por assunto e por perfil; atraso médio; acervo parado
- Configurações: perfil, biblioteca, regras (prazos, multa/dia, validade da reserva), tema e idioma

Mais a página 404.

## O que faz disto uma biblioteca, e não um admin genérico

- **Obra × exemplar.** A obra (ISBN) é a ficha bibliográfica; o exemplar é o objeto físico, com número de tombo e situação própria — no acervo, emprestado, em manutenção, extraviado. A disponibilidade é derivada da contagem de exemplares livres, nunca de um campo gravado.
- **Prazo por perfil do leitor.** Aluno 7 dias / 2 renovações, professor 21 / 4, comunidade 14 / 1. O prazo e o limite de itens saem do perfil, e a tela mostra qual regra aplicou — antes de confirmar, não depois.
- **Renovação bloqueada por reserva.** Se a obra tem fila, a renovação é recusada dizendo quantos leitores estão esperando. Regra clássica de biblioteca e o tipo de coisa que um admin genérico não tem.
- **Multa derivada.** `dias de atraso × valor/dia`, com teto no valor de reposição da obra e isenção para o perfil que a tiver. Calculada na hora, com a memória linha a linha, nunca gravada.
- **Fila de reservas com validade.** Quando um exemplar volta, a primeira reserva da fila vira "disponível para retirada" e vale N dias; expirada, passa automaticamente para o próximo e a anterior fica "não retirada". É função pura sobre a data recebida, para o resultado não depender do relógio.

## Tecnologias

- Angular 19 com componentes standalone e signals
- Tailwind CSS v4 compilado pelo Tailwind CLI em `src/styles.tw.css`
- `@angular/service-worker` para o PWA instalável
- Angular Router com `loadComponent` lazy e guarda `CanActivateFn`
- Transloco 8 para as traduções (en, es, pt-BR)
- ApexCharts 5 via ng-apexcharts
- `@tanstack/angular-table` para as tabelas com ordenação e filtro
- Reactive Forms nos formulários de cadastro
- RxJS 7.8

## Requisitos

- Node.js 18 ou mais novo
- npm

## Como rodar

```bash
npm install
npm start
```

O script `start` compila a folha de estilo do Tailwind e então roda o `ng serve`. A autenticação é simulada em um serviço com signals, então não é preciso backend. Conta de demonstração:

- `bibliotecario@acervo.com` / `demo123`

Qualquer e-mail e senha não vazios entram; o par acima é a conta sugerida na tela de login e a dona dos dados de exemplo.

## Build de produção

```bash
npm run build
```

Compila o CSS e depois o bundle do Angular em `dist/browser/`.

## Estrutura do projeto

```
src/
├── app/
│   ├── components/{app,layout,lb,ui}/
│   ├── core/              data (types, mock, query), services, guards, page-title
│   ├── lib/               formatação, plurais de i18n, idioma ativo
│   ├── pages/{public,app}/
│   └── app.routes.ts
├── assets/i18n/           en.json, es.json, pt-BR.json
└── styles.css             entrada do Tailwind (compilada em styles.tw.css)
```

As regras de negócio moram em `src/app/core/data/query.ts` como funções puras — `dueDateFor`, `availableCopies`, `canRenew`, `fineFor`, `holdQueue`, `promoteHold` — e todas as telas leem delas. O `LibraryService` guarda só fatos.

## Tema e customização

O Tailwind CSS v4 é configurado em CSS, não em arquivo de configuração JavaScript. A folha de estilo importa o Tailwind, declara a variante dark e define os tokens dentro de `@theme`: a fonte Outfit, breakpoints extras e a rampa de cor da marca (`--color-brand-25` até `--color-brand-950`). Os tokens semânticos de superfície usam o prefixo `--tx-`. O dark mode é uma classe no elemento raiz, alternada em runtime e persistida. A cor e o ícone do assunto são dados, então acrescentar um assunto é mudança de dado, não de template.

Como o compilador do Angular não entrega os templates inline ao pipeline do PostCSS, a folha de estilo é pré-compilada pelo `@tailwindcss/cli`: o `src/styles.css` declara `@source "./app/**/*.{html,ts}"` e o script `tailwind:build` gera o `src/styles.tw.css`, que é o arquivo que o `angular.json` carrega. Os scripts `build` e `start` já rodam isso para você.

## Internacionalização

O template vem com três idiomas: inglês, espanhol e português do Brasil. O idioma do navegador é detectado no primeiro acesso e o seletor do cabeçalho guarda a escolha. Os plurais seguem as regras CLDR do idioma ativo, então as contagens saem certas nos três. Datas, moeda e durações são formatadas por idioma.

## O mesmo sistema em outras tecnologias

O mesmo sistema existe em cinco tecnologias, com as mesmas telas e a mesma identidade visual, e todas são gratuitas:

- React 19: https://github.com/danilo62x/library-react
- Vue 3.5: https://github.com/danilo62x/library-vue3
- Laravel 11 + Blade: https://github.com/danilo62x/library-laravel
- HTML estático: https://github.com/danilo62x/library-html

O catálogo completo, de templates grátis e pagos, está em https://template.dev.br

## Apoie este projeto

Este template é gratuito e licenciado sob MIT. Se ele te poupou tempo, você pode apoiar o trabalho com uma doação em https://template.dev.br/doar?template=library-angular

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
