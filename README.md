# Project Development Handbook

A catalog of Markdown guides for coding agents. The CLI installs one handbook tailored to your project type, language, framework, and architecture and links it from `AGENTS.md`, without changing your project code.

## Usage

Requires Node.js 22+, npm, Git, and HTTPS access to the private GitHub repository. The CLI is fetched from GitHub, not the npm registry.

From your project root, run:

```sh
npm exec --yes --package='git+https://github.com/alfarlab/project-development-handbook.git#v0.0.6' -- pdh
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

Backend and frontend handbooks can coexist. Reinstalling the same project type replaces its entire handbook, including local edits, only if you confirm with `y` or `yes`.

## AGENTS.md

Agents load a skill only when they decide a task matches its description, and some agents do not scan `.agents/skills/`. To make every session read the handbook, the CLI creates or updates `AGENTS.md` in the current directory with this block:

```markdown
<!-- pdh:start -->
## Development handbooks

Before planning, writing, or reviewing code, read the handbook for that code and every reference it lists:

- `.agents/skills/development-handbook-backend/SKILL.md`
- `.agents/skills/development-handbook-frontend/SKILL.md`
<!-- pdh:end -->
```

The list contains every handbook installed under `.agents/skills/`. The CLI rewrites only the text between the markers and leaves the rest of `AGENTS.md` unchanged; delete the block to remove it. If the markers are unmatched or repeated, or `AGENTS.md` is a symlink, the CLI installs the handbook but leaves `AGENTS.md` untouched and exits with an error; fix the file or paste the block by hand.

For agents that read another file, such as `CLAUDE.md` for Claude Code, add `@AGENTS.md` to that file or copy the block into it.
