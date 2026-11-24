# Author: Jiaqi LI
param([string]$ImageFolder = (Join-Path (Split-Path $PSScriptRoot -Parent) 'Leica_Photo'))

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$outputFolder = Join-Path $ImageFolder 'optimized'
[System.IO.Directory]::CreateDirectory($outputFolder) | Out-Null
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$variants = @(
    @{Name = 'thumb'; Size = 640; Quality = 78L},
    @{Name = 'display'; Size = 1600; Quality = 84L}
)
$totalOriginal = 0L
$totalOptimized = 0L
$count = 0
foreach ($file in (Get-ChildItem -LiteralPath $ImageFolder -File | Where-Object { $_.Extension.ToLowerInvariant() -in @('.jpg', '.jpeg') })) {
    $image = [System.Drawing.Image]::FromFile($file.FullName)
    try {
        if ($image.PropertyIdList -contains 274) {
            $orientation = [BitConverter]::ToUInt16($image.GetPropertyItem(274).Value, 0)
            $rotations = @{2 = 'RotateNoneFlipX'; 3 = 'Rotate180FlipNone'; 4 = 'Rotate180FlipX'; 5 = 'Rotate90FlipX'; 6 = 'Rotate90FlipNone'; 7 = 'Rotate270FlipX'; 8 = 'Rotate270FlipNone'}
            if ($rotations.ContainsKey([int]$orientation)) {
                $image.RotateFlip([System.Drawing.RotateFlipType]$rotations[[int]$orientation])
            }
        }
        $totalOriginal += $file.Length
        foreach ($variant in $variants) {
            $scale = [Math]::Min([double]1, [double]$variant.Size / [Math]::Max($image.Width, $image.Height))
            $width = [Math]::Max(1, [int][Math]::Round($image.Width * $scale))
            $height = [Math]::Max(1, [int][Math]::Round($image.Height * $scale))
            $bitmap = New-Object System.Drawing.Bitmap($width, $height)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            $parameters = New-Object System.Drawing.Imaging.EncoderParameters(1)
            try {
                $graphics.Clear([System.Drawing.Color]::White)
                $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $graphics.DrawImage($image, 0, 0, $width, $height)
                $parameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, $variant.Quality)
                $target = Join-Path $outputFolder ($file.Name + '-' + $variant.Name + '.jpg')
                $bitmap.Save($target, $codec, $parameters)
                $totalOptimized += (Get-Item -LiteralPath $target).Length
                $count++
            } finally {
                $parameters.Dispose()
                $graphics.Dispose()
                $bitmap.Dispose()
            }
        }
    } finally { $image.Dispose() }
}
[PSCustomObject]@{Generated = $count; OriginalMB = [Math]::Round($totalOriginal / 1MB, 2); BothVariantsMB = [Math]::Round($totalOptimized / 1MB, 2)}