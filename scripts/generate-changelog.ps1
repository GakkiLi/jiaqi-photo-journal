# Author: Jiaqi LI
# Generates assets/js/changelog.js from git commit history using Semantic Versioning (MAJOR.MINOR.PATCH).
param(
    [string]$OutputPath = (Join-Path (Split-Path $PSScriptRoot -Parent) 'assets\js\changelog.js')
)

$ErrorActionPreference = 'Stop'

# Commits that look like "Add ..." in phrasing but are minor copy/docs tweaks (Patch instead of Minor).
$patchOverrides = @(
    '77eb405', # Add Leica M9 information to About
    '20f5b51', # Add About tooltip and sort home carousel by capture date
    'fd32572'  # Add bilingual photography-focused repository overview
)

# Commits that introduce a new feature without starting with "Add ".
$minorOverrides = @(
    'abfe794', # Show logo markers when zooming into the map
    '0ed5e00', # Show a loading spinner while full-size photos load
    '786f831', # Make 3D globe the default map and add an animated Moon
    '51ec52c'  # Support split photo backups
)

$raw = git --no-pager log --reverse --date=short --format="%h%x1f%ad%x1f%s%x1f%b%x1e"
$text = ($raw -join "`n")
$chunks = $text -split [char]0x1E | Where-Object { $_.Trim().Length -gt 0 }

$major = 1
$minor = 0
$patch = 0
$entries = @()

for ($i = 0; $i -lt $chunks.Count; $i++) {
    $parts = $chunks[$i].TrimStart("`r", "`n") -split [char]0x1F, 4
    if ($parts.Count -lt 3) { continue }
    $hash = $parts[0].Trim()
    $date = $parts[1].Trim()
    $summary = $parts[2].Trim()
    $bodyRaw = if ($parts.Count -ge 4) { $parts[3] } else { '' }

    # Strip Co-authored-by trailers and blank edges from description lines.
    $descLines = @(
        ($bodyRaw -split "`r?`n") |
            ForEach-Object { $_.Trim() } |
            Where-Object { $_ -and -not ($_ -match '^Co-authored-by:') } |
            ForEach-Object { $_ -replace '^[-*]\s+', '' }
    )

    if ($i -eq 0) {
        $kind = 'major'
    } elseif ($minorOverrides -contains $hash) {
        $minor++
        $patch = 0
        $kind = 'minor'
    } elseif ($patchOverrides -contains $hash) {
        $patch++
        $kind = 'patch'
    } elseif ($summary -match '^Add\b') {
        $minor++
        $patch = 0
        $kind = 'minor'
    } else {
        $patch++
        $kind = 'patch'
    }

    $entries += [ordered]@{
        version = "$major.$minor.$patch"
        kind = $kind
        date = $date
        commit = $hash
        summary = $summary
        details = $descLines
    }
}

# Newest release first for display.
[array]::Reverse($entries)
$json = ConvertTo-Json -InputObject $entries -Depth 4 -Compress

$js = @"
// Author: Jiaqi LI
// Generated from git history by scripts/generate-changelog.ps1.
window.siteChangelog = (() => {
  const releases = $json;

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
"@

[System.IO.File]::WriteAllText($OutputPath, $js, (New-Object System.Text.UTF8Encoding($false)))
[PSCustomObject]@{ Releases = $entries.Count; LatestVersion = $entries[0].version; Output = $OutputPath }
