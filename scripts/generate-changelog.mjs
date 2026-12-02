// Author: Jiaqi LI
// Generates assets/js/changelog.js from git commit history using Semantic Versioning (MAJOR.MINOR.PATCH).
// Runs automatically during Netlify builds (see netlify.toml).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(rootDir, 'assets', 'js', 'changelog.js');

// Commits that look like "Add ..." in phrasing but are minor copy/docs tweaks (Patch instead of Minor).
const patchOverrides = new Set([
  '77eb405', // Add Leica M9 information to About
  '20f5b51', // Add About tooltip and sort home carousel by capture date
  'fd32572'  // Add bilingual photography-focused repository overview
]);

// Commits that introduce a new feature without starting with "Add ".
const minorOverrides = new Set([
  'abfe794', // Show logo markers when zooming into the map
  '0ed5e00', // Show a loading spinner while full-size photos load
  '786f831', // Make 3D globe the default map and add an animated Moon
  '51ec52c'  // Support split photo backups
]);

function git(args) {
  return execFileSync('git', args, { cwd: rootDir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

function classify(hash, summary, isInitial) {
  if (isInitial) return 'major';
  if (minorOverrides.has(hash)) return 'minor';
  if (patchOverrides.has(hash)) return 'patch';
  if (/^Add\b/.test(summary)) return 'minor';
  return 'patch';
}

function readExistingReleases() {
  if (!existsSync(outputPath)) return [];
  try {
    const content = readFileSync(outputPath, 'utf8');
    const match = content.match(/const releases = (\[[\s\S]*?\]);/);
    if (!match) return [];
    const parsed = JSON.parse(match[1]);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadGitCommits() {
  try {
    const shallow = git(['rev-parse', '--is-shallow-repository']).trim();
    if (shallow === 'true') {
      try { git(['fetch', '--unshallow', '--quiet']); } catch {}
    }
  } catch {}

  const raw = git(['--no-pager', 'log', '--reverse', '--date=short', '--format=%h%x1f%ad%x1f%s%x1f%b%x1e']);
  const commits = [];
  for (const chunk of raw.split('\x1e')) {
    const trimmed = chunk.replace(/^[\r\n]+/, '');
    if (!trimmed) continue;
    const parts = trimmed.split('\x1f');
    if (parts.length < 3) continue;
    const hash = parts[0].trim();
    const date = parts[1].trim();
    const summary = parts[2].trim();
    const bodyRaw = parts[3] || '';
    const details = bodyRaw
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line && !/^Co-authored-by:/i.test(line))
      .map(line => line.replace(/^[-*]\s+/, ''));
    commits.push({ commit: hash, date, summary, details });
  }
  return commits;
}

function buildReleases(commits, existing) {
  const hasFullHistory = commits.length > 0 && commits[0].commit === 'db2c126';
  if (hasFullHistory || existing.length === 0) {
    let major = 1;
    let minor = 0;
    let patch = 0;
    const entries = commits.map((item, index) => {
      const kind = classify(item.commit, item.summary, index === 0);
      if (index > 0) {
        if (kind === 'minor') { minor += 1; patch = 0; }
        else { patch += 1; }
      }
      return {
        version: `${major}.${minor}.${patch}`,
        kind,
        date: item.date,
        commit: item.commit,
        summary: item.summary,
        details: item.details
      };
    });
    return entries.reverse();
  }

  // Fallback for shallow clones when unshallow is unavailable: preserve existing history and append only new commits.
  const known = new Set(existing.map(entry => entry.commit));
  const unseen = commits.filter(item => !known.has(item.commit));
  if (!unseen.length) return existing;

  const latestParts = String(existing[0]?.version || '1.0.0').split('.').map(Number);
  let major = Number.isFinite(latestParts[0]) ? latestParts[0] : 1;
  let minor = Number.isFinite(latestParts[1]) ? latestParts[1] : 0;
  let patch = Number.isFinite(latestParts[2]) ? latestParts[2] : 0;

  const added = unseen.map(item => {
    const kind = classify(item.commit, item.summary, false);
    if (kind === 'minor') { minor += 1; patch = 0; }
    else { patch += 1; }
    return {
      version: `${major}.${minor}.${patch}`,
      kind,
      date: item.date,
      commit: item.commit,
      summary: item.summary,
      details: item.details
    };
  });
  return [...added.reverse(), ...existing];
}

const existing = readExistingReleases();
const commits = loadGitCommits();
const releases = buildReleases(commits, existing);

const js = `// Author: Jiaqi LI
// Generated from git history by scripts/generate-changelog.mjs.
window.siteChangelog = (() => {
  const releases = ${JSON.stringify(releases)};

  function escapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function translate(text) {
    return globalThis.siteI18n ? globalThis.siteI18n.t(text) : text;
  }

  function mountAdmin(container) {
    if (!container) return;
    const latest = releases[0]?.version || '1.0.0';
    const items = releases.map(entry => {
      const details = Array.isArray(entry.details) && entry.details.length
        ? '<ul class="changelog-details">' + entry.details.map(line => '<li>' + escapeText(line) + '</li>').join('') + '</ul>'
        : '';
      return '<li class="changelog-entry">' +
        '<div class="changelog-entry-head">' +
          '<span class="changelog-version changelog-kind-' + escapeText(entry.kind) + '">v' + escapeText(entry.version) + '</span>' +
          '<time class="changelog-date" datetime="' + escapeText(entry.date) + '">' + escapeText(entry.date) + '</time>' +
          '<code class="changelog-commit">' + escapeText(entry.commit) + '</code>' +
        '</div>' +
        '<p class="changelog-summary">' + escapeText(entry.summary) + '</p>' +
        details +
      '</li>';
    }).join('');

    container.innerHTML =
      '<details class="admin-changelog">' +
        '<summary class="admin-changelog-summary">' +
          '<span class="admin-changelog-title" id="changelog-admin-title">' + escapeText(translate('Version history')) + '</span>' +
          '<span class="admin-changelog-meta">v' + escapeText(latest) + ' · ' + releases.length + '</span>' +
        '</summary>' +
        '<p class="changelog-rule">' + escapeText(translate('Semantic versioning (MAJOR.MINOR.PATCH): Minor (+0.1.0) for new features, Patch (+0.0.1) for fixes and refinements.')) + '</p>' +
        '<ol class="changelog-list">' + items + '</ol>' +
      '</details>';
  }

  return { releases, mountAdmin };
})();
`;

writeFileSync(outputPath, js, 'utf8');
console.log(`Generated ${releases.length} releases (latest v${releases[0]?.version || '1.0.0'}) -> ${outputPath}`);
