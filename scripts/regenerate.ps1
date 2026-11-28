# Regenerates index.html from local logs and, if anything changed, shows the diff and
# commits and pushes to origin/main only after a human types y (DESIGN.md: a human reviews
# excerpts, paths, and identifiers before publishing; GitHub Pages redeploys on push).
#
# Run manually:   powershell -File scripts\regenerate.ps1
# Or double-click scripts\publish.bat (see README.md "갱신").

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

node scripts/regenerate.js
if ($LASTEXITCODE -ne 0) {
    Write-Error "regenerate.js failed, aborting (no commit)."
    exit 1
}

git add index.html hermes-workspace-structure.html hermes-agent-architecture.html
$diff = git diff --cached --stat
if ([string]::IsNullOrWhiteSpace($diff)) {
    Write-Host "No changes since last run — nothing to commit."
    exit 0
}

Write-Host $diff
$answer = Read-Host "Reviewed excerpts/paths/identifiers for privacy? Commit and push? (y/N)"
if ($answer -ne "y") {
    git reset -q
    Write-Host "Not published. Changes stay in the working tree; staging was cleared."
    exit 0
}

git commit -m "Auto-update dashboard data ($(Get-Date -Format 'yyyy-MM-dd HH:mm'))"
git push origin main
Write-Host "Committed and pushed."
