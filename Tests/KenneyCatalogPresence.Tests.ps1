$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$catalog = Join-Path $root "Assets\_Game\Scripts\Core\KenneyCatalog.cs"
$resources = Join-Path $root "Assets\_Game\Resources"

if (-not (Test-Path $catalog)) { throw "Missing catalog $catalog" }

function To-FbxRelativePath([string]$resourcePath) {
    if ([string]::IsNullOrWhiteSpace($resourcePath)) { return "" }
    $trimmed = $resourcePath.Trim().Replace('\','/')
    if ($trimmed.EndsWith(".fbx") -or $trimmed.EndsWith(".FBX")) { return $trimmed }
    return $trimmed + ".fbx"
}

# Drive the same public strings the game ships.
$source = Get-Content $catalog -Raw
$matches = [regex]::Matches($source, '"Kenney/[^"]+"')
$paths = @()
foreach ($m in $matches) {
    $p = $m.Value.Trim('"')
    if ($p -ne "Kenney" -and $paths -notcontains $p) { $paths += $p }
}

if ($paths.Count -lt 20) { throw "Catalog parsed too few paths: $($paths.Count)" }

$missing = @()
foreach ($p in $paths) {
    $rel = (To-FbxRelativePath $p).Replace('/',[IO.Path]::DirectorySeparatorChar)
    $full = Join-Path $resources $rel
    if (-not (Test-Path $full)) { $missing += $full }
}

if ($missing.Count -gt 0) {
    throw ("Missing curated FBX files:`n" + ($missing -join "`n"))
}

$toFbx = To-FbxRelativePath "Kenney/Trees/tree_default"
if ($toFbx -ne "Kenney/Trees/tree_default.fbx") {
    throw "ToFbxRelativePath mismatch: $toFbx"
}

Write-Host "PASS KenneyCatalogPresence $($paths.Count) meshes on disk"
exit 0
