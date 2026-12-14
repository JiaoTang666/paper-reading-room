$ErrorActionPreference = 'Stop'
$previous = $env:DASHSCOPE_API_KEY
try {
    if (-not $previous) {
        $key = Read-Host '粘贴重置后的百炼 API Key（输入隐藏，仅本次使用）' -AsSecureString
        $env:DASHSCOPE_API_KEY = [System.Net.NetworkCredential]::new('', $key).Password
        $key.Dispose()
    }
    node (Join-Path $PSScriptRoot 'service/local.mjs')
} finally {
    $env:DASHSCOPE_API_KEY = $previous
}
