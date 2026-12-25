$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$model = Join-Path $root 'assets\modelos\1797559963390-63st3y-flower-bouquet.glb'
if (-not (Test-Path -LiteralPath $model)) { throw "No se encontró el modelo: $model" }
$bytes = [IO.File]::ReadAllBytes($model)
$chunkSize = 8MB
for ($i = 0; $i * $chunkSize -lt $bytes.Length; $i++) {
  $start = $i * $chunkSize
  $length = [Math]::Min($chunkSize, $bytes.Length - $start)
  $chunk = New-Object byte[] $length
  [Array]::Copy($bytes, $start, $chunk, 0, $length)
  $target = "$model.part-{0:D2}" -f ($i + 1)
  [IO.File]::WriteAllBytes($target, $chunk)
  Write-Output "$target ($length bytes)"
}
