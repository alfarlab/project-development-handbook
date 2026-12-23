# Project Development Handbook

A catalog of Markdown guides for coding agents. The CLI installs one handbook tailored to your project type, language, framework, and architecture without changing your project code.

## Usage

Requires Node.js 22+, npm, Git, and HTTPS access to the private GitHub repository. The CLI is fetched from GitHub, not the npm registry.

From your project root, run:

```sh
npm exec --yes --package='git+https://github.com/alfarlab/project-development-handbook.git#v0.0.5' -- pdh
```

The GitHub repository must have a default branch for npm to resolve the tag.

Choose **Project type / Language / Framework / Architecture**. The CLI installs:

```text
.agents/skills/development-handbook-<project-type>/
├── SKILL.md
└── references/
    ├── language-standard.md
    ├── framework-standard.md
    └── architecture-standard.md
```

`SKILL.md` includes the project-type guidance and links to the installed references. The CLI writes `framework-standard.md` only if the selected framework has a guide in the catalog.

Backend and frontend handbooks can coexist. Reinstalling the same project type replaces its entire handbook, including local edits, only if you confirm with `y` or `yes`. If your agent does not discover the skill automatically, point it to that file.
