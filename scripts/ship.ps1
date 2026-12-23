#requires -version 5.1
<#
.SYNOPSIS
    Krama Home: ship a change. Branch, secret scan, commit, push, pull request, wait for the checks, merge.

.DESCRIPTION
    GitHub's own rule against a bad merge is not switched on here, so this script is the
    gate. It merges only when the checks have passed on
    exactly the commit it pushed, and it stops with "Nothing was merged" in every other case.

    This repository only. The school version has its own script and they share nothing.

    Safe to run again: the same command carries on from where it stopped.

.PARAMETER Branch
    A short name for this change, such as "home-public-pages".

.PARAMETER Message
    What changed, in one line. It becomes the pull request's title and the commit on main.

.PARAMETER AutoMerge
    Merge as soon as the checks pass. Without it, the script stops there and prints the command.

.EXAMPLE
    .\scripts\ship.ps1 -Branch "home-public-pages" -Message "The public pages" -AutoMerge
#>

param(
    [Parameter(Mandatory = $true)][string]$Branch,
    [Parameter(Mandatory = $true)][string]$Message,
    [switch]$AutoMerge
)

# "Continue", so that a git or gh command that fails reaches the check written after it.
# Under "Stop", Windows PowerShell turns any message on the error stream into a crash.
$ErrorActionPreference = "Continue"
$PSNativeCommandUseErrorActionPreference = $false

$Repo = "sg2499/Krama-B2C"
$Workflow = ".github/workflows/ci.yml"
$CheckJob = "checks"

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Ok($text)   { Write-Host "    $text" -ForegroundColor Green }
function Warn($text) { Write-Host "    $text" -ForegroundColor Yellow }

# --- Is this the right place? ------------------------------------------------
# The folder above this one holds key files. Git must never start there.
Step "Checking where we are"
foreach ($tool in @("git", "gh", "python")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is not available. Activate .venv, or install it, and run this again." }
}
$home_ = Split-Path -Parent $PSScriptRoot
Set-Location $home_
$top = git rev-parse --show-toplevel 2>$null
if ($LASTEXITCODE -ne 0 -or -not $top) { throw "This folder is not a Git repository yet. Do the first push first." }
if ((Resolve-Path $top).Path.TrimEnd('\', '/') -ne (Resolve-Path $home_).Path.TrimEnd('\', '/')) {
    throw "Git starts at '$top', not inside Krama_Home. Stop: that folder may hold key files. Nothing was done."
}
$origin = "$(git remote get-url origin 2>$null)"
if ($origin -notmatch "[:/]sg2499/Krama-B2C(\.git)?$") { throw "This repository points at '$origin', not at $Repo. Nothing was done." }
if ($Branch -notmatch "^[A-Za-z0-9][A-Za-z0-9._/-]*$" -or $Branch -in @("main", "master", "HEAD")) {
    throw "Give the change a branch name of its own, such as home-public-pages. Nothing goes straight to main."
}
if (-not (Test-Path $Workflow)) { throw "$Workflow is missing, so GitHub would have nothing to check. Nothing was done." }
gh auth status *>$null
if ($LASTEXITCODE -ne 0) { throw "Not signed in to GitHub. Run: gh auth login" }
git config core.hooksPath .githooks
Ok "Krama_Home, and signed in to GitHub."

# --- Branch --------------------------------------------------------------------
Step "Branch: $Branch"
git fetch -q origin main
if ($LASTEXITCODE -ne 0) { throw "Could not reach GitHub to read main. Nothing was done." }
$merged = gh pr list --repo $Repo --head $Branch --state merged --json number --jq "length" 2>$null
if ($LASTEXITCODE -ne 0) { throw "Could not read the pull requests on GitHub. Nothing was done." }
if ("$merged".Trim() -ne "0") { throw "'$Branch' was used for a change that is already merged. Choose a new branch name. Nothing was done." }
git rev-parse -q --verify "refs/heads/$Branch" *>$null
if ($LASTEXITCODE -eq 0) {
    git checkout -q $Branch
} else {
    # Always from the newest main, carrying the edited files along.
    git checkout -q -b $Branch origin/main
}
if ($LASTEXITCODE -ne 0) { throw "Could not switch to $Branch (see above). Nothing was committed." }
Ok "On $Branch."

# --- Stage, then look at exactly what would be committed --------------------------
Step "Checking what is about to be committed"
git add -A
if ($LASTEXITCODE -ne 0) { throw "git add failed (see above)." }
git diff --cached --check
if ($LASTEXITCODE -ne 0) {
    git reset -q
    throw "Stray spaces in the lines listed above. Nothing was committed."
}
python scripts/check_no_secrets.py --staged
if ($LASTEXITCODE -ne 0) {
    git reset -q
    throw "The secret scan found something, or could not run (see above). Nothing was committed or pushed."
}
Ok "No key files, no secrets, no stray spaces."

# --- Commit and push ------------------------------------------------------------
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    $ahead = "$(git rev-list --count origin/main..HEAD)".Trim()
    if ($ahead -eq "0") { throw "There is nothing to ship: no file has changed since main." }
    Warn "Nothing new to commit. Carrying on with what is already on this branch."
} else {
    Step "Committing"
    git --no-pager diff --cached --stat
    git commit -q -m "$Message"
    if ($LASTEXITCODE -ne 0) { throw "git commit failed (see above). Nothing was pushed." }
    Ok "Committed."
}
git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE -ne 0) {
    # Another change went live since this branch was made. The checks must see both together.
    Warn "main has moved on. Bringing it into this branch."
    git merge -q --no-edit origin/main
    if ($LASTEXITCODE -ne 0) {
        git merge --abort
        throw "This change and the newest main edit the same lines. Your commit is safe on $Branch. Nothing was pushed. Tell Claude."
    }
}
Step "Pushing to GitHub"
git push -q -u origin $Branch
if ($LASTEXITCODE -ne 0) { throw "git push failed (see above). Nothing was merged." }
$sha = "$(git rev-parse HEAD)".Trim()
Ok "Pushed $($sha.Substring(0, 7))."

Step "Opening the pull request"
$open = gh pr list --repo $Repo --head $Branch --state open --json number --jq "length" 2>$null
if ("$open".Trim() -in @("", "0")) {
    gh pr create --repo $Repo --title "$Message" --body "Shipped with scripts/ship.ps1. The title says what changed." --base main --head $Branch
    if ($LASTEXITCODE -ne 0) { throw "Could not open the pull request (see above). Nothing was merged." }
} else { Ok "It is already open." }

# --- Wait for the checks on this exact commit -------------------------------------
function Get-Api($path) {
    $out = gh api $path 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $out) { return $null }
    try { return (($out -join "`n") | ConvertFrom-Json) } catch { return $null }
}
function Get-Run {
    # The newest run of our own workflow for this commit's pull request. A cancelled
    # run was replaced by a newer one, so it decides nothing.
    $data = Get-Api "repos/$Repo/actions/runs?head_sha=$sha&event=pull_request&per_page=30"
    if (-not $data) { return $null }
    return $data.workflow_runs | Where-Object { $_.path -eq $Workflow -and $_.conclusion -ne "cancelled" } |
        Sort-Object { [int64]$_.run_number } | Select-Object -Last 1
}

Step "Waiting for the checks on $($sha.Substring(0, 7))"
$pause = if ($env:KRAMA_SHIP_PAUSE) { [int]$env:KRAMA_SHIP_PAUSE } else { 10 }
$run = $null
for ($i = 0; $i -lt 180; $i++) {
    $run = Get-Run
    if ($run -and $run.status -eq "completed") { break }
    if ($i -gt 0 -and $i % 6 -eq 0) {
        Write-Host "    $(if ($run) { "Still running" } else { "GitHub has not started them yet" }) ($([int]($i * $pause / 60)) min)..."
    }
    Start-Sleep -Seconds $pause
}
if (-not $run) { throw "GitHub never started the checks. Nothing was merged. Look at https://www.githubstatus.com, then run this same command again." }
if ($run.status -ne "completed") { throw "The checks have not finished after 30 minutes. Nothing was merged. Run this same command again to carry on waiting." }
$jobs = Get-Api "repos/$Repo/actions/runs/$($run.id)/jobs?per_page=30"
$job = if ($jobs) { $jobs.jobs | Where-Object { $_.name -eq $CheckJob } | Select-Object -First 1 } else { $null }
if ($job -and $job.conclusion -eq "failure" -and -not $job.runner_id -and @($job.steps).Count -eq 0) {
    # No machine and no steps: GitHub refused to start the job. Usually that is billing.
    throw "GitHub did not start the checks, so this says nothing about your change. Nothing was merged. Open $($run.html_url) and read the reason at the bottom of that page. Once it is settled, press Re-run jobs there, then run this same command again."
}
if ($run.conclusion -ne "success" -or -not $job -or $job.conclusion -ne "success") {
    throw "The checks did not pass. Nothing was merged, and the live site has not changed. See $($run.html_url)"
}
Ok "The checks passed."

# --- Merge ----------------------------------------------------------------------
if (-not $AutoMerge) {
    Write-Host "`nReady. To put it live, run the same command with -AutoMerge." -ForegroundColor Green
    return
}
Step "Merging"
git fetch -q origin main
if ($LASTEXITCODE -ne 0) { throw "Could not reach GitHub to read main. Nothing was merged. Run this same command again." }
git merge-base --is-ancestor origin/main $sha
if ($LASTEXITCODE -ne 0) { throw "main moved on while the checks ran. Nothing was merged. Run this same command again: it brings the two together and checks them." }
# --match-head-commit: GitHub refuses if anything was added after the checks ran.
gh pr merge $Branch --repo $Repo --squash --match-head-commit $sha
if ($LASTEXITCODE -ne 0) { throw "GitHub refused the merge (see above). Nothing was merged. Tell Claude." }
git checkout -q main
if ($LASTEXITCODE -eq 0) { git pull -q --ff-only origin main }
if ($LASTEXITCODE -ne 0) { Warn "Merged, but this folder could not move to the new main. Tell Claude before the next change." }
else {
    git branch -q -D $Branch
    git push -q origin --delete $Branch 2>$null
}
Ok "Merged into main. Vercel should now be building it for https://krama-home.vercel.app"
