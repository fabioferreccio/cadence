import fs from 'node:fs';
import path from 'node:path';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-(?:alpha|beta|rc)\.\d+)?$/;
const ROOT = process.cwd();

const PATHS = {
  packageJson: path.join(ROOT, 'package.json'),
  tauriConf: path.join(ROOT, 'src-tauri', 'tauri.conf.json'),
  cargoToml: path.join(ROOT, 'src-tauri', 'Cargo.toml'),
  changelog: path.join(ROOT, 'CHANGELOG.md'),
};

function readCargoVersion(content) {
  const pkgMatch = content.match(/\[package\][\s\S]*?(?=\r?\n\[|$)/);
  if (!pkgMatch) {
    throw new Error('Could not find [package] section in src-tauri/Cargo.toml');
  }
  const verMatch = pkgMatch[0].match(/^version\s*=\s*"([^"]+)"/m);
  if (!verMatch) {
    throw new Error('Could not find version field in [package] section of src-tauri/Cargo.toml');
  }
  return verMatch[1];
}

function updateCargoVersion(content, nextVersion) {
  const pkgMatch = content.match(/\[package\][\s\S]*?(?=\r?\n\[|$)/);
  if (!pkgMatch || pkgMatch.index === undefined) {
    throw new Error('Could not find [package] section in src-tauri/Cargo.toml');
  }
  const updatedSection = pkgMatch[0].replace(
    /^version\s*=\s*"[^"]+"/m,
    `version = "${nextVersion}"`,
  );
  return (
    content.slice(0, pkgMatch.index) +
    updatedSection +
    content.slice(pkgMatch.index + pkgMatch[0].length)
  );
}

function readChangelogVersion(content) {
  const match = content.match(/^## \[([^\]]+)\]/m);
  if (!match) {
    throw new Error('Could not find release heading "## [<version>]" in CHANGELOG.md');
  }
  return match[1];
}

function checkParity() {
  const pkg = JSON.parse(fs.readFileSync(PATHS.packageJson, 'utf8'));
  const tauri = JSON.parse(fs.readFileSync(PATHS.tauriConf, 'utf8'));
  const cargo = readCargoVersion(fs.readFileSync(PATHS.cargoToml, 'utf8'));
  const changelog = readChangelogVersion(fs.readFileSync(PATHS.changelog, 'utf8'));

  const versions = {
    'package.json': pkg.version,
    'src-tauri/tauri.conf.json': tauri.version,
    'src-tauri/Cargo.toml': cargo,
    'CHANGELOG.md': changelog,
  };

  const unique = new Set(Object.values(versions));
  if (unique.size !== 1) {
    console.error('Version parity check FAILED:');
    for (const [file, ver] of Object.entries(versions)) {
      console.error(`  ${file}: ${ver}`);
    }
    process.exit(1);
  }

  const version = [...unique][0];
  if (!SEMVER_RE.test(version)) {
    console.error(`Version "${version}" does not match SemVer 2.0.0 channel format.`);
    process.exit(1);
  }

  console.log(`Version parity OK: ${version}`);
}

function bumpVersion(nextVersion) {
  if (!SEMVER_RE.test(nextVersion)) {
    console.error(
      `Invalid version "${nextVersion}". Expected X.Y.Z or X.Y.Z-(alpha|beta|rc).N`,
    );
    process.exit(1);
  }

  // Read all files first before writing to keep updates atomic in intent.
  const pkgRaw = fs.readFileSync(PATHS.packageJson, 'utf8');
  const tauriRaw = fs.readFileSync(PATHS.tauriConf, 'utf8');
  const cargoRaw = fs.readFileSync(PATHS.cargoToml, 'utf8');
  const changelogRaw = fs.readFileSync(PATHS.changelog, 'utf8');

  const pkg = JSON.parse(pkgRaw);
  const tauri = JSON.parse(tauriRaw);

  pkg.version = nextVersion;
  tauri.version = nextVersion;

  const updatedCargo = updateCargoVersion(cargoRaw, nextVersion);
  const today = new Date().toISOString().slice(0, 10);
  const hasEntry = new RegExp(`^## \\[${nextVersion.replace(/\./g, '\\.')}\\]`, 'm').test(
    changelogRaw,
  );

  let updatedChangelog = changelogRaw;
  if (!hasEntry) {
    const newSection = [
      `## [${nextVersion}] - ${today}`,
      '',
      '### Breaking Changes',
      '- None.',
      '',
      '### Features',
      '- Milestone update (summarize delivered features here).',
      '',
      '### Fixes',
      '- None.',
      '',
      '### Performance',
      '- None.',
      '',
    ].join('\n');

    const firstHeading = changelogRaw.search(/^## \[/m);
    if (firstHeading >= 0) {
      updatedChangelog =
        changelogRaw.slice(0, firstHeading) + newSection + '\n' + changelogRaw.slice(firstHeading);
    } else {
      updatedChangelog = changelogRaw.trimEnd() + '\n\n' + newSection;
    }
  }

  fs.writeFileSync(PATHS.packageJson, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  fs.writeFileSync(PATHS.tauriConf, `${JSON.stringify(tauri, null, 2)}\n`, 'utf8');
  fs.writeFileSync(PATHS.cargoToml, updatedCargo, 'utf8');
  fs.writeFileSync(PATHS.changelog, updatedChangelog, 'utf8');

  console.log(`Updated version atomically to ${nextVersion} across all 4 files.`);
}

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--check') {
  checkParity();
} else if (args.length === 1 && args[0] && !args[0].startsWith('-')) {
  bumpVersion(args[0]);
} else {
  console.error('Usage: node scripts/bump-version.mjs <version | --check>');
  process.exit(1);
}
