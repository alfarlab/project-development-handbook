# Project Development Handbook

Markdown prompt catalog for coding agents. Pick a project type, language, framework, and architecture to install one handbook skill for that stack. No app scaffolding or changes to project code.

## Install a handbook

Requires Node.js 22 or later. From the root of the target project, once the package is published, run:

```sh
npx @alfarlab/pdh
```

Choose a number at each prompt, in this order: **Project type / Language / Framework / Architecture**. Each menu shows only branches under the previous selection.

| Project type | Language | Framework | Architecture |
| --- | --- | --- | --- |
| Frontend | JavaScript, TypeScript | React | Feature-Based |
| Backend | JavaScript, Python, Rust, TypeScript | Framework-agnostic | Layered, Modular |
| Backend | Rust | Axum | Vertical-Slice Modular |

**Backend / Rust / Axum / Vertical-Slice Modular** installs the full Rust Backend Engineering Standard (DX-First) as the architecture guide.

For **Frontend / TypeScript / React / Feature-Based**, the result is:

```text
.agent/skill/project-development-handbook/
├── SKILL.md
└── references/
    ├── feature-based.md
    ├── frontend.md
    ├── react.md
    └── typescript.md
```

Point your agent at `SKILL.md` if it does not discover skills at that path. The index links to the selected references; the selected architecture guide owns file placement and dependency rules, while any framework guide covers framework conventions. Project and language guides cover coding standards and verification.

If the destination folder already exists, the CLI stops without overwriting it. To regenerate, review and move the old folder first.

## Develop locally

```sh
npm test
node bin/pdh.mjs --help
```

To try the CLI before publishing, run `node /path/to/project-development-handbook/bin/pdh.mjs` from the target project.

## Catalog layout

```text
catalog/
└── <project>/
    ├── project.md
    └── <language>/
        ├── language.md
        └── <framework>/
            ├── framework.md       # optional
            └── <architecture>/
                └── architecture.md
```

The CLI reads each menu from the child directories of the selected branch. Add guides in their stack-specific branch and extend `test/pdh.test.mjs` when adding install paths. The same architecture slug can have different content in different branches.
