// Turn a site from sites/<name> into a standalone folder that uses this repo as a git clone in ./framework (D-020).
//
//   mkdir C:\...\Projects\notary2 ; cd C:\...\Projects\notary2
//   git clone https://github.com/milkcodelabs/Website_framework.git framework
//   node framework/scripts/standalone.mjs notary
//   pnpm run setup        (install + build the framework packages)
//   pnpm build | pnpm deploy | pnpm run framework:update
//
// Copies the site files into the current folder, links the @wf packages from ./framework/packages via a pnpm
// workspace, and adds the scripts to build and update the framework. Refuses to overwrite existing files.
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const name = process.argv[2];
const fw = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(fw, 'sites', name ?? '');
const dest = process.cwd();
if (!name || !existsSync(join(src, 'package.json'))) {
  const sites = readdirSync(join(fw, 'sites'));
  console.error(`Usage: node framework/scripts/standalone.mjs <site>   (one of: ${sites.join(', ')})`);
  process.exit(1);
}
if (join(dest, 'framework') !== fw) {
  console.error(`Run this from the folder that contains the framework clone as ./framework (now: ${dest}).`);
  process.exit(1);
}
const clash = readdirSync(src).filter((f) => !['node_modules', 'dist', '.astro', 'test'].includes(f) && existsSync(join(dest, f)));
if (clash.length) {
  console.error(`Not overwriting existing files: ${clash.join(', ')}`);
  process.exit(1);
}

// 1. Site files (tests stay in the framework repo: they need its e2e helpers).
cpSync(src, dest, {
  recursive: true,
  filter: (p) => !/[\\/](node_modules|dist|\.astro|test)([\\/]|$)/.test(p.slice(src.length)),
});

// 2. Link the framework packages.
writeFileSync(join(dest, 'pnpm-workspace.yaml'), `# Standalone site: this folder is the site, framework/ is a git clone of milkcodelabs/Website_framework.
# Until the @wf packages are published (D-005, D-020) they are linked from that clone.
packages:
  - framework/packages/*
onlyBuiltDependencies:
  - esbuild
  - sharp
ignoredBuiltDependencies:
  - "@firebase/util"
  - protobufjs
  - re2
`);

// 3. Scripts and the tools the framework build needs.
const pkgPath = join(dest, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const fwPkg = JSON.parse(readFileSync(join(fw, 'package.json'), 'utf8'));
const { ['test:e2e']: _drop, ...scripts } = pkg.scripts ?? {};
pkg.scripts = {
  setup: 'pnpm install && pnpm run framework:build',
  'framework:build': 'pnpm -r --filter "./framework/packages/**" run build',
  'framework:update': 'git -C framework pull && pnpm install && pnpm run framework:build',
  ...scripts,
};
pkg.devDependencies = Object.fromEntries(Object.entries({
  ...pkg.devDependencies,
  '@types/node': fwPkg.devDependencies['@types/node'],
  typescript: fwPkg.devDependencies.typescript,
}).sort(([a], [b]) => a.localeCompare(b)));
pkg.engines = fwPkg.engines;
pkg.packageManager = fwPkg.packageManager;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
appendFileSync(join(dest, '.gitignore'), 'framework/\n');

console.log(`✓ ${name} copied into ${dest}. Next: pnpm run setup, then pnpm build.`);
