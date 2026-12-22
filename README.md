# Project Development Handbook

A catalog of Markdown guides for coding agents. The CLI installs one handbook tailored to your project type, language, framework, and architecture without changing your project code.

## Usage

Requires Node.js 22+, npm, Git, and HTTPS access to the private GitHub repository. The CLI is fetched from GitHub, not the npm registry.

From your project root, run:

```sh
npm exec --yes --package='git+https://github.com/alfarlab/project-development-handbook.git#v0.0.2' -- pdh
```

The GitHub repository must have a default branch for npm to resolve the tag.

Choose **Project type / Language / Framework / Architecture**. The CLI writes `.agent/skill/project-development-handbook/SKILL.md` and its references. If your agent does not discover the skill automatically, point it to that file. Existing handbooks are not overwritten.
