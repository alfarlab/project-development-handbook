# Project Development Handbook

A catalog of Markdown guides for coding agents. The CLI installs one handbook tailored to your project type, language, framework, and architecture without changing your project code.

## Usage

Requires Node.js 22+, Git, and SSH access to the GitHub repository. No npm registry or dependencies required.

Clone the tagged release once, then run the CLI from your project root:

```sh
git clone --branch v0.0.2 git@github.com:alfarlab/project-development-handbook.git "$HOME/project-development-handbook"
cd /path/to/your-project
node "$HOME/project-development-handbook/bin/pdh.mjs"
```

Choose **Project type / Language / Framework / Architecture**. The CLI writes `.agent/skill/project-development-handbook/SKILL.md` and its references. If your agent does not discover the skill automatically, point it to that file. Existing handbooks are not overwritten.
