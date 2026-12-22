# Project Development Handbook

Markdown prompt catalog for coding agents. Pick a project type, then a frontend framework or backend architecture, and a language to install one handbook skill with only the references you need. No app scaffolding or changes to project code.

## Install a handbook

Requires Node.js 22 or later. From the root of the target project, once the package is published, run:

```sh
npx @alfarlab/pdh
```

Choose a number at each prompt:

| Choice | Options |
| --- | --- |
| Project type | Frontend, Backend |
| Frontend framework | React |
| Backend architecture | Layered (technical responsibilities), Modular (product features or capabilities) |
| Language | TypeScript or JavaScript for either project type; Python for Backend |

For Frontend / React / TypeScript, the result is:

```text
.agent/skill/project-development-handbook/
├── SKILL.md
└── references/
    ├── frontend.md
    ├── react.md
    └── typescript.md
```

Point your agent at `SKILL.md` if it does not discover skills at that path. The index links to the selected references; the selected framework or architecture guide owns file placement and dependency rules, while project and language guides cover coding standards and verification.

If the destination folder already exists, the CLI stops without overwriting it. To regenerate, review and move the old folder first.

## Develop locally

```sh
npm test
node bin/pdh.mjs --help
```

To try the CLI before publishing, run `node /path/to/project-development-handbook/bin/pdh.mjs` from the target project.

Edit frontend framework guides in `catalog/framework/` and backend architecture guides in `catalog/architecture/backend/`. When adding choices, update the relevant menu in `bin/pdh.mjs` and extend `test/pdh.test.mjs`.
