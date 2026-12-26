// Author: Jiaqi LI
// Generates assets/js/changelog.js from git commit history using Semantic Versioning (MAJOR.MINOR.PATCH).
// Runs automatically during Netlify builds (see netlify.toml).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(rootDir, process.argv.includes('--dist') ? 'dist' : '.', 'assets', 'js', 'changelog.js');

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

  function buildGroups(list) {
    const bySeries = new Map();
    const ordered = [];
    for (const entry of list) {
      const [maj = '1', min = '0'] = String(entry.version).split('.');
      const key = maj + '.' + min;
      if (!bySeries.has(key)) {
        const group = { key, main: null, patches: [] };
        bySeries.set(key, group);
        ordered.push(group);
      }
      const group = bySeries.get(key);
      if (entry.kind === 'minor' || entry.kind === 'major') {
        if (!group.main) group.main = entry;
        else group.patches.push(entry);
      } else {
        group.patches.push(entry);
      }
    }
    for (const group of ordered) {
      if (!group.main && group.patches.length) group.main = group.patches.shift();
    }
    return ordered;
  }

  function matchesQuery(entry, query) {
    if (!query) return true;
    const text = [entry.version, entry.date, entry.commit, entry.summary, ...(entry.details || [])].join(' ').toLowerCase();
    return text.includes(query);
  }

  function renderDetails(entry) {
    if (Array.isArray(entry.details) && entry.details.length) {
      return '<ul class="changelog-details">' + entry.details.map(line => '<li>' + escapeText(line) + '</li>').join('') + '</ul>';
    }
    return '<p class="changelog-details-empty">' + escapeText(translate('No additional notes for this release.')) + '</p>';
  }

  function mountAdmin(container) {
    if (!container) return;
    const latest = releases[0]?.version || '1.0.0';
    const allGroups = buildGroups(releases);
    const featureCount = releases.filter(item => item.kind === 'minor' || item.kind === 'major').length;
    const patchCount = releases.length - featureCount;
    const state = {
      filter: 'all',
      query: '',
      openSpurs: new Set(allGroups.slice(0, 2).map(group => group.key)),
      openStations: new Set(releases[0] ? [releases[0].commit] : [])
    };

    container.innerHTML =
      '<details class="admin-changelog">' +
        '<summary class="admin-changelog-summary">' +
          '<span class="admin-changelog-title" id="changelog-admin-title">' + escapeText(translate('Version history')) + '</span>' +
          '<span class="admin-changelog-meta">v' + escapeText(latest) + ' · ' + releases.length + '</span>' +
        '</summary>' +
        '<div class="changelog-metro-head">' +
          '<div class="changelog-metro-stats">' +
            '<span class="changelog-line-badge">LINE M1</span>' +
            '<span>' + featureCount + ' ' + escapeText(translate('Minor')) + ' · ' + patchCount + ' ' + escapeText(translate('Patch')) + '</span>' +
          '</div>' +
          '<div class="changelog-metro-legend" aria-hidden="true">' +
            '<span class="changelog-legend-item"><span class="changelog-dot-sample is-major"></span>' + escapeText(translate('Latest / Origin')) + '</span>' +
            '<span class="changelog-legend-item"><span class="changelog-dot-sample"></span>' + escapeText(translate('Minor')) + '</span>' +
            '<span class="changelog-legend-item"><span class="changelog-dot-sample is-patch"></span>' + escapeText(translate('Patch')) + '</span>' +
          '</div>' +
        '</div>' +
        '<p class="changelog-rule">' + escapeText(translate('Semantic versioning (MAJOR.MINOR.PATCH): Minor (+0.1.0) for new features, Patch (+0.0.1) for fixes and refinements.')) + '</p>' +
        '<div class="changelog-metro-toolbar">' +
          '<div class="changelog-metro-filters" role="group">' +
            '<button type="button" class="changelog-filter-btn" data-changelog-filter="all" aria-pressed="true">' + escapeText(translate('All lines')) + '</button>' +
            '<button type="button" class="changelog-filter-btn" data-changelog-filter="major-minor" aria-pressed="false">' + escapeText(translate('Main line only')) + '</button>' +
          '</div>' +
          '<label class="changelog-metro-search">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
            '<input type="search" data-changelog-search placeholder="' + escapeText(translate('Search version or feature…')) + '" aria-label="' + escapeText(translate('Search version or feature…')) + '">' +
          '</label>' +
        '</div>' +
        '<div class="changelog-metro-map" role="region" aria-label="' + escapeText(translate('Version history')) + '"></div>' +
      '</details>';

    const panel = container.querySelector('.admin-changelog');
    const mapEl = container.querySelector('.changelog-metro-map');

    function renderMap() {
      const q = state.query.trim().toLowerCase();
      const visibleGroups = [];
      for (const group of allGroups) {
        const mainMatches = group.main && matchesQuery(group.main, q);
        const matchedPatches = state.filter === 'major-minor'
          ? []
          : group.patches.filter(patch => matchesQuery(patch, q));
        if (mainMatches || matchedPatches.length) {
          visibleGroups.push({
            key: group.key,
            main: group.main,
            patches: matchedPatches,
            forceOpenSpurs: Boolean(q && matchedPatches.length)
          });
        }
      }

      const previousScroll = mapEl.scrollTop;
      if (!visibleGroups.length) {
        mapEl.innerHTML = '<p class="changelog-metro-empty">' + escapeText(translate('No matching stations found.')) + '</p>';
        return;
      }

      mapEl.innerHTML = visibleGroups.map((group, idx) => {
        const main = group.main;
        const isLatest = idx === 0 && !q;
        const isMajor = main.kind === 'major';
        const isOpen = state.openStations.has(main.commit);
        const hasPatches = group.patches.length > 0;
        const spursOpen = hasPatches && (group.forceOpenSpurs || state.openSpurs.has(group.key));
        const isTerminal = idx === visibleGroups.length - 1 && !spursOpen;

        const spurToggle = hasPatches
          ? '<div class="metro-spur-toggle-wrap">' +
              '<div class="metro-spur-toggle-rail"></div>' +
              '<button type="button" class="metro-spur-toggle" data-toggle-spur="' + escapeText(group.key) + '" aria-expanded="' + String(spursOpen) + '">' +
                '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 2 4 4-4 4"/></svg>' +
                '<span>' + group.patches.length + ' · v' + escapeText(group.key) + '.x</span>' +
              '</button>' +
            '</div>'
          : '';

        const spurRows = hasPatches
          ? '<div class="metro-spurs">' + group.patches.map(patch => {
              const patchOpen = state.openStations.has(patch.commit);
              return '<div class="changelog-entry metro-spur-row' + (patchOpen ? ' is-open' : '') + '">' +
                '<div class="metro-spur-main-rail"></div>' +
                '<div class="metro-spur-branch"><div class="metro-spur-dot"></div></div>' +
                '<div class="metro-spur-body">' +
                  '<button type="button" class="metro-spur-btn" data-toggle-station="' + escapeText(patch.commit) + '" aria-expanded="' + String(patchOpen) + '">' +
                    '<span class="changelog-entry-head">' +
                      '<span class="changelog-version changelog-kind-' + escapeText(patch.kind) + '">v' + escapeText(patch.version) + '</span>' +
                      '<time class="changelog-date" datetime="' + escapeText(patch.date) + '">' + escapeText(patch.date) + '</time>' +
                      '<code class="changelog-commit">' + escapeText(patch.commit) + '</code>' +
                    '</span>' +
                    '<p class="changelog-summary metro-spur-summary">' + escapeText(patch.summary) + '</p>' +
                    (patchOpen ? renderDetails(patch) : '') +
                  '</button>' +
                '</div>' +
              '</div>';
            }).join('') + '</div>'
          : '';

        return '<article class="metro-group' + (spursOpen ? ' has-open-spurs' : '') + (isTerminal ? ' is-terminal' : '') + '">' +
          '<div class="changelog-entry metro-station' + (isLatest ? ' is-latest' : '') + (isMajor ? ' is-major' : '') + (isOpen ? ' is-open' : '') + '">' +
            '<div class="metro-rail"><div class="metro-node"></div></div>' +
            '<div class="metro-station-body">' +
              '<button type="button" class="metro-station-btn" data-toggle-station="' + escapeText(main.commit) + '" aria-expanded="' + String(isOpen) + '">' +
                '<span class="changelog-entry-head">' +
                  '<span class="changelog-version changelog-kind-' + escapeText(main.kind) + '">v' + escapeText(main.version) + '</span>' +
                  '<time class="changelog-date" datetime="' + escapeText(main.date) + '">' + escapeText(main.date) + '</time>' +
                  '<code class="changelog-commit">' + escapeText(main.commit) + '</code>' +
                '</span>' +
                '<p class="changelog-summary">' + escapeText(main.summary) + '</p>' +
                (isOpen ? renderDetails(main) : '') +
              '</button>' +
            '</div>' +
          '</div>' +
          spurToggle +
          spurRows +
        '</article>';
      }).join('');
      mapEl.scrollTop = previousScroll;
    }

    panel.addEventListener('click', event => {
      const filterBtn = event.target.closest('[data-changelog-filter]');
      if (filterBtn) {
        state.filter = filterBtn.dataset.changelogFilter;
        panel.querySelectorAll('[data-changelog-filter]').forEach(btn =>
          btn.setAttribute('aria-pressed', String(btn === filterBtn))
        );
        renderMap();
        return;
      }
      const spurBtn = event.target.closest('[data-toggle-spur]');
      if (spurBtn) {
        const key = spurBtn.dataset.toggleSpur;
        if (state.openSpurs.has(key)) state.openSpurs.delete(key);
        else state.openSpurs.add(key);
        renderMap();
        return;
      }
      const stationBtn = event.target.closest('[data-toggle-station]');
      if (stationBtn) {
        const commit = stationBtn.dataset.toggleStation;
        if (state.openStations.has(commit)) state.openStations.delete(commit);
        else state.openStations.add(commit);
        renderMap();
      }
    });

    panel.addEventListener('input', event => {
      if (event.target.matches('[data-changelog-search]')) {
        state.query = event.target.value;
        renderMap();
      }
    });

    renderMap();
  }

  return { releases, mountAdmin };
})();
`;

writeFileSync(outputPath, js, 'utf8');
console.log(`Generated ${releases.length} releases (latest v${releases[0]?.version || '1.0.0'}) -> ${outputPath}`);
