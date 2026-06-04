<#
.SYNOPSIS
    Compare GitInsight cycle-insights "By repo" metrics against GitHub search.

.DESCRIPTION
    Semantics (matches current UI):
      T·O = tasks created in period AND currently open (is:open)
      T·C = tasks created in period AND closed by period end
      B·O = bugs created in period AND currently open (is:open)
      B·C = bugs created in period AND closed by period end
    T·O and T·C are mutually exclusive. Issues closed after period end appear in neither.

    Uses gh api /search/issues with created:, closed:, and label: qualifiers.

    Classification mapping (mirrors IssueClassifier logic, label-only):
      Task  = no bug/feature label (default fallback — most issues have no labels)
      Bug   = has any bug label (type:bug, bug, regression, customer-reported, error-log)
              AND no feature label
      (feature = has type:feature or feature label — excluded from both counts)

    Note: GitHub native issueType cannot be filtered by search API. Issues whose
    issueType overrides label classification will show as a delta vs the system UI.

    Rate limit: GitHub search API = 10 req/min. Script sleeps 7s between calls.
    Full run (6 period×repo × ~4 queries) ≈ 3 minutes.

.PARAMETER Repos          One or more "owner/repo" strings.
.PARAMETER FeatureStart   Feature period start (yyyy-MM-dd).
.PARAMETER FeatureEnd     Feature period end   (yyyy-MM-dd).
.PARAMETER CooldownEnd    Cooldown period end  (yyyy-MM-dd).
.PARAMETER ReferenceValues  Hashtable "period/shortRepo" → @{TO=n;TC=n;BO=n;BC=n}.
.PARAMETER ThrottleSeconds  Sleep between API calls (default 7).

.EXAMPLE
    $ref = @{
        "feature/core"  = @{TO=16;TC=57;BO=2;BC=0}
        "feature/erp"   = @{TO=74;TC=67;BO=14;BC=8}
        "cooldown/core" = @{TO=1;TC=3;BO=1;BC=10}
        "cooldown/erp"  = @{TO=23;TC=11;BO=7;BC=20}
        "full/core"     = @{TO=15;TC=62;BO=2;BC=11}
        "full/erp"      = @{TO=81;TC=94;BO=14;BC=35}
    }
    .\compare-cycle-metrics.ps1 `
        -Repos "beneviasoftware/core","beneviasoftware/erp" `
        -FeatureStart "2026-03-29" -FeatureEnd "2026-05-07" -CooldownEnd "2026-05-23" `
        -ReferenceValues $ref
#>
param(
    [string[]]  $Repos           = @("beneviasoftware/core", "beneviasoftware/erp"),
    [string]    $FeatureStart    = "2026-03-29",
    [string]    $FeatureEnd      = "2026-05-07",
    [string]    $CooldownEnd     = "2026-05-23",
    [hashtable] $ReferenceValues = $null,
    [int]       $ThrottleSeconds = 7
)

Set-StrictMode -Off
$ErrorActionPreference = "Stop"

# Label sets (must match IssueClassificationSettings in DB)
$BUG_LABELS     = @('type:bug', 'bug', 'regression', 'customer-reported', 'error-log')
$FEATURE_LABELS = @('type:feature', 'feature')

# Build the "exclude bugs and features" qualifier string for task queries
$taskExclude = ($BUG_LABELS + $FEATURE_LABELS | ForEach-Object { '-label:"' + $_ + '"' }) -join ' '

# Build individual bug label sub-queries (OR logic via separate API calls)
# Bug = has any bug label AND not a feature label
$featExclude = ($FEATURE_LABELS | ForEach-Object { '-label:"' + $_ + '"' }) -join ' '

# ── helper: call search API and return total_count ─────────────────────────────
function Count-Search([string]$q) {
    Start-Sleep -Seconds $ThrottleSeconds
    $encoded = [Uri]::EscapeDataString($q)
    $result  = gh api "/search/issues?q=$encoded&per_page=1" 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "API error for: $q`n$result"
        return -1
    }
    $json = $result | Out-String | ConvertFrom-Json
    return [int]$json.total_count
}

# ── count bugs for a given base query + state qualifier ───────────────────────
# GitHub search can't OR labels, so we sum label:type:bug + label:bug-only + fallbacks
# We exclude already-counted labels to avoid double-counting
function Count-Bugs([string]$base, [string]$stateQ) {
    $total = 0
    $counted = @()    # track which labels we've included to avoid double-count

    foreach ($lbl in $BUG_LABELS) {
        $exclude = ($FEATURE_LABELS + $counted | ForEach-Object { '-label:"' + $_ + '"' }) -join ' '
        $q = "$base $stateQ $featExclude -label:`"$lbl`"" # wrong — need label: not -label:
        # build: label:lbl + exclude previously counted bug labels
        $prevExclude = ($counted | ForEach-Object { '-label:"' + $_ + '"' }) -join ' '
        $q = "$base $stateQ label:`"$lbl`" $featExclude $prevExclude"
        $n = Count-Search $q
        if ($n -gt 0) { $total += $n }
        $counted += $lbl
    }
    return $total
}

# ── compute T·O, T·C, B·O, B·C for one repo + one period ─────────────────────
# Flow semantics:
#   T·O / B·O = created in period (single query each, regardless of close state)
#   T·C / B·C = created in period AND closed within period
function Get-Counts([string]$repo, [string]$from, [string]$to, [string]$end) {
    $base = "is:issue repo:$repo created:$from..$to"

    Write-Host "    T·O  is:open" -NoNewline
    $tO = Count-Search "$base $taskExclude is:open"
    Write-Host " = $tO"

    Write-Host "    T·C  closed:$from..$to" -NoNewline
    $tC = Count-Search "$base $taskExclude closed:$from..$to"
    Write-Host " = $tC"

    Write-Host "    B·O  is:open (summing bug labels)" -NoNewline
    $bO = Count-Bugs $base "is:open"
    Write-Host " = $bO"

    Write-Host "    B·C  closed:$from..$to (summing bug labels)" -NoNewline
    $bC = Count-Bugs $base "closed:$from..$to"
    Write-Host " = $bC"

    return [PSCustomObject]@{
        TO = $tO
        TC = $tC
        BO = $bO
        BC = $bC
    }
}

# ── period table ───────────────────────────────────────────────────────────────
$cooldownStart = [DateTime]::Parse($FeatureEnd).AddDays(1).ToString("yyyy-MM-dd")

$periods = @(
    [PSCustomObject]@{ Name="feature";  From=$FeatureStart;  To=$FeatureEnd;  End=$FeatureEnd  }
    [PSCustomObject]@{ Name="cooldown"; From=$cooldownStart; To=$CooldownEnd; End=$CooldownEnd }
    [PSCustomObject]@{ Name="full";     From=$FeatureStart;  To=$CooldownEnd; End=$CooldownEnd }
)

# ── collect ────────────────────────────────────────────────────────────────────
$rows = [System.Collections.Generic.List[PSCustomObject]]::new()

foreach ($period in $periods) {
    foreach ($repo in $Repos) {
        $short = $repo.Split("/")[-1]
        $key   = "$($period.Name)/$short"
        Write-Host ""
        Write-Host "[$key]  created:$($period.From)..$($period.To)  end:$($period.End)"
        $gh = Get-Counts $repo $period.From $period.To $period.End
        $ui = if ($ReferenceValues -and $ReferenceValues.ContainsKey($key)) { $ReferenceValues[$key] } else { $null }
        $rows.Add([PSCustomObject]@{ Key=$key; GH=$gh; UI=$ui })
    }
}

# ── print table ────────────────────────────────────────────────────────────────
$hasRef = $null -ne $ReferenceValues
Write-Host ""
Write-Host ("=" * 94)
if ($hasRef) {
    Write-Host ("{0,-18}  {1,5} {2,5} {3,5} {4,5}   {5,5} {6,5} {7,5} {8,5}  {9}" -f `
        "Period/Repo","T·O","T·C","B·O","B·C","T·O","T·C","B·O","B·C","")
    Write-Host ("{0,-18}  {1,-22}   {2,-22}  {3}" -f "","<-- GitHub Search -->","<-- System UI  -->","Result")
} else {
    Write-Host ("{0,-18}  {1,5} {2,5} {3,5} {4,5}" -f "Period/Repo","T·O","T·C","B·O","B·C")
    Write-Host ("{0,-18}  {1}" -f "","<-- GitHub Search -->")
}
Write-Host ("-" * 94)

foreach ($r in $rows) {
    $g = $r.GH
    if ($hasRef -and $r.UI) {
        $u    = $r.UI
        $ok   = ($g.TO -eq $u.TO -and $g.TC -eq $u.TC -and $g.BO -eq $u.BO -and $g.BC -eq $u.BC)
        $flag = if ($ok) { "MATCH" } else { "DIFF" }
        Write-Host ("{0,-18}  {1,5} {2,5} {3,5} {4,5}   {5,5} {6,5} {7,5} {8,5}  [{9}]" -f `
            $r.Key,$g.TO,$g.TC,$g.BO,$g.BC,$u.TO,$u.TC,$u.BO,$u.BC,$flag)
        if (-not $ok) {
            $names  = @("T·O","T·C","B·O","B·C")
            $gv     = @($g.TO,$g.TC,$g.BO,$g.BC)
            $uv     = @($u.TO,$u.TC,$u.BO,$u.BC)
            $deltas = (0..3 | Where-Object { $gv[$_] -ne $uv[$_] } | ForEach-Object {
                $d = $gv[$_] - $uv[$_]
                "$($names[$_]) GH=$($gv[$_]) UI=$($uv[$_]) ($(if($d -gt 0){'+'}else{''})$d)"
            }) -join "  "
            Write-Host "  --> $deltas"
        }
    } else {
        Write-Host ("{0,-18}  {1,5} {2,5} {3,5} {4,5}" -f $r.Key,$g.TO,$g.TC,$g.BO,$g.BC)
    }
}

Write-Host ("=" * 94)
Write-Host ""
Write-Host "T·O = created in period AND is:open  |  T·C = created in period AND closed within period"
Write-Host "Task = no bug/feature label  |  Bug = has type:bug OR bug OR fallback label"
Write-Host "Native issueType not filterable via search — DIFF expected for native-Bug issues with task labels."
