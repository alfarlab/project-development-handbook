#!/usr/bin/env node
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';

const destination = ['.agent', 'skill', 'project-development-handbook'];
const target = join(...destination);
const catalog = new URL('../catalog/', import.meta.url);
const projects = { frontend: 'Frontend', backend: 'Backend' };
const frameworks = { react: 'React' };
const architectures = { layered: 'Layered', modular: 'Modular' };
const languages = { typescript: 'TypeScript', javascript: 'JavaScript' };

async function choose(lines, title, choices) {
  const entries = Object.entries(choices);
  stdout.write(`\n${title}\n${entries.map(([, label], i) => `  ${i + 1}) ${label}`).join('\n')}\n`);
  while (true) {
    stdout.write('> ');
    const answer = await lines.next();
    if (answer.done) throw new Error('Selection cancelled. No handbook installed.');
    const index = entries.findIndex((_, i) => answer.value.trim() === String(i + 1));
    if (index >= 0) return entries[index][0];
    stdout.write(`Choose ${entries.length === 1 ? '1' : `1–${entries.length}`}.\n`);
  }
}

function checkDestination() {
  let path = '';
  for (const [i, segment] of destination.entries()) {
    path = join(path, segment);
    const entry = lstatSync(path, { throwIfNoEntry: false });
    if (!entry) return;
    if (i === destination.length - 1) throw new Error(`${target} already exists; no files overwritten.`);
    if (!entry.isDirectory()) throw new Error(`${path} is not a regular directory.`);
  }
}

function install(project, guideType, guide, language) {
  const guideDirectory = project === 'frontend' ? 'framework' : 'architecture/backend';
  const references = [
    [project, `project/${project}.md`],
    [guide, `${guideDirectory}/${guide}.md`],
    [language, `language/${language}.md`],
  ].map(([name, path]) => [`${name}.md`, readFileSync(new URL(path, catalog))]);
  const index = readFileSync(new URL('SKILL.md', catalog), 'utf8')
    .replace('{project}', project)
    .replace('{guideType}', guideType)
    .replace('{guide}', guide)
    .replace('{language}', language);

  checkDestination();
  mkdirSync(join(...destination.slice(0, -1)), { recursive: true });
  mkdirSync(target);
  try {
    const folder = join(target, 'references');
    mkdirSync(folder);
    for (const [name, content] of references) {
      writeFileSync(join(folder, name), content, { flag: 'wx' });
    }
    writeFileSync(join(target, 'SKILL.md'), index, { flag: 'wx' });
  } catch (error) {
    // ponytail: Leave partial output visible on I/O errors rather than risk deleting edits.
    throw new Error(`Installation incomplete at ${target}. Review or move the folder before retrying. ${error.message}`);
  }
}

async function main(args) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    console.log(`Usage: npx @alfarlab/pdh\n\nChoose a project type, then a frontend framework or backend architecture, and a language.\nInstalls a handbook in ${target} under the current directory.`);
    return;
  }
  if (args.length) throw new Error('No arguments expected. Use --help for usage.');
  checkDestination();

  const input = createInterface({ input: stdin, output: stdout, crlfDelay: Infinity });
  input.on('SIGINT', () => input.close());
  let project, guideType, guide, language;
  try {
    const lines = input[Symbol.asyncIterator]();
    project = await choose(lines, 'Project type', projects);
    const isFrontend = project === 'frontend';
    guideType = isFrontend ? 'Framework' : 'Architecture';
    guide = await choose(lines, guideType, isFrontend ? frameworks : architectures);
    language = await choose(lines, 'Language', isFrontend ? languages : { ...languages, python: 'Python' });
  } finally {
    input.close();
  }

  install(project, guideType, guide, language);
  console.log(`Installed ${join(target, 'SKILL.md')}`);
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(`pdh: ${error.message}`);
  process.exitCode = 1;
}
