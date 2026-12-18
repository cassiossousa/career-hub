---
title: career-hub
repo: https://github.com/cassiossousa/career-hub
demo: https://professional-portfolio-mu-gray.vercel.app
featured: true
category: fullstack
technologies:
  - React
  - TypeScript
  - Material UI
  - Vite
  - Jest
  - ESLint
  - WXT
summary:
  - 'Monorepo npm-workspaces: SPA de portfólio público, SPA privado de job tracker, extensão de navegador e pacotes compartilhados ui/i18n'
  - 'Regras de ESLint compartilhadas via pacote publicado @cassioss/eslint-plugin'
  - 'Geração automatizada de currículo e exportação de PDF pelo navegador a partir de metadados de projetos do GitHub'
highlights:
  - Regras de ESLint personalizadas publicadas como @cassioss/eslint-plugin
  - Monorepo npm-workspaces com pacotes compartilhados de ui e i18n
  - Geração automatizada de currículo e PDF pelo navegador
  - Acessibilidade WCAG 2.1 AA verificada em testes e2e
  - Projetos sincronizados ao vivo dos READMEs do GitHub
---

[English](README.md) | [Português (pt-BR)](README.pt-BR.md)

# career-hub

Monorepo npm-workspaces para uma presença profissional pessoal: uma SPA de portfólio pública, uma SPA privada de job tracker, uma extensão de navegador, pacotes compartilhados `ui`/`i18n` e regras de ESLint compartilhadas via `@cassioss/eslint-plugin`. O portfólio é construído com React, TypeScript, Vite e Material UI; conteúdo e projetos do GitHub são servidos pelo backend separado career-hub-api, com snapshots por locale commitados como fallback offline.

## Resumo do Projeto

- Monorepo npm-workspaces: SPA de portfólio, SPA de job tracker, extensão de navegador, pacotes compartilhados e regras de ESLint compartilhadas de `@cassioss/eslint-plugin`.
- Construí um portfólio de desenvolvedor com React, TypeScript e Vite.
- Implementei geração automática de currículo a partir de metadados de projetos armazenados em repositórios.
- Adicionei um currículo imprimível pelo navegador que pode ser salvo como PDF.

## Stack Tecnológica

### Core

- Vite
- TypeScript
- React
- Material UI

### Testes

- Jest

### Ferramentas

- ESLint
- Prettier

## Destaques de Arquitetura

- Repositórios do GitHub são a única fonte de verdade para metadados de projetos.
- Páginas de currículo são geradas dinamicamente a partir de dados estruturados de projetos.
- O conteúdo do currículo é gerado a partir de metadados de projetos e experiência profissional embutidos.

## Estrutura de Workspaces

- `apps/professional-portfolio` contém o site de portfólio React/Vite.
- `apps/job-tracker` contém o app React/Vite de job tracker.
- `apps/professional-portfolio/src/data` guarda os snapshots de conteúdo por locale commitados, usados como fallback offline.
- `scripts` contém ferramentas de manutenção e gates do repositório.
- `apps/*` e `packages/*` são fronteiras de workspace npm (pacotes compartilhados `ui` e `i18n` ficam em `packages/`).
- Regras de ESLint compartilhadas (`@cassioss/max-leaf-conditions`,
  `@cassioss/no-boolean-dispatch`, `@cassioss/no-lint-suppressions`,
  `@cassioss/no-number-suffix`, `@cassioss/no-filename-number-suffix`,
  `@cassioss/no-undeclared-env-var`, `@cassioss/no-dynamic-env-var`,
  `@cassioss/unicode-guard`) são publicadas pelo pacote
  `@cassioss/eslint-plugin` (fonte: `cassiossousa/eslint`), espalhadas
  na flat config raiz junto à integração `env-example` de variáveis de
  ambiente. As entradas `allow` de sufixo de nome de arquivo (snapshots
  do Playwright, `.devin/hooks.v1.json`, `.agents/hills/`) ficam em
  `EXTERNAL_CONTRACT_RULES` em `eslintShared.ts`.

Cada app é um frontend estático implantado como seu próprio projeto Vercel (Root Directory = `apps/<app>`). O portfólio é implantado publicamente; o job tracker é implantado de forma privada — seu projeto Vercel tem Deployment Protection → Vercel Authentication → "All Deployments" ativado, porque `VITE_API_KEY` é embutida no bundle e nunca deve ser acessível sem login no Vercel. Variáveis de build do job-tracker (`VITE_API_URL`, `VITE_API_KEY`) são definidas no dashboard da Vercel, nunca commitadas; localmente ficam em arquivos `.env*.local` ignorados pelo git (veja `apps/job-tracker/.env.example`). A API backend fica no repositório separado `career-hub-api`.

## Principais Funcionalidades

- Geração automática de currículo a partir de metadados de projetos
- Suporte multi-idioma
- Interface acessível e responsiva
- Listagem dinâmica de projetos

## Qualidade

- Testes unitários com Jest
- Testes de componentes com @testing-library
- Código type-safe com TypeScript
- Lint com ESLint, Oxlint e Biome; regras personalizadas publicadas via `@cassioss/eslint-plugin`
- `npm run verify-all` executa a suíte completa de gates: verificações rápidas (oxlint, Biome, Prettier, secretlint), tipos, ESLint tipado, pisos de cobertura do Jest, build, orçamento de bundle, dead-code (knip), arquitetura (dependency-cruiser) e os gates de invariantes do repo (código duplicado, vocabulário, literais de dados, guardas de regressão, variáveis de ambiente, mocks de API, drift de standards e mais).
- O desenvolvimento do plugin fica no repositório separado `cassiossousa/eslint`
- Hooks de pre-commit corrigem e formatam arquivos staged com Oxlint, Biome e Prettier.
- Hooks de pre-push executam a suíte `verify-push` — verificações rápidas por arquivo mais gates do repo (tipos, árvore, dead-code, código duplicado, orçamento de bundle e mais) dentro de um pequeno orçamento de tempo; ESLint tipado, Jest e auditorias ficam no CI.
- O CI de pull request executa testes incrementais de mutação Stryker nos arquivos fonte alterados.

## Demo

https://professional-portfolio-mu-gray.vercel.app

## Repositório

https://github.com/cassiossousa/career-hub

## Desenvolvimento

```bash
npm install
npm run dev
npm run dev-job-tracker
```

O conteúdo do portfólio (documentos + projetos do GitHub) é buscado do
career-hub-api em tempo de execução, com snapshots por locale commitados
em `apps/professional-portfolio/src/data/` como fallback offline. Para
atualizar os snapshots, execute `npm run check-export-snapshot` (precisa
da API acessível; `--check` verifica a atualidade).

O dev server do Vite faz proxy de `/api` para `http://localhost:8000` por
padrão; sobrescreva com `API_PROXY_TARGET`. A API backend fica no
repositório separado `career-hub-api`.
