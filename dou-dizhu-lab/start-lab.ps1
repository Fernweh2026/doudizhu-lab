$ErrorActionPreference = 'SilentlyContinue'
$port = 5173
$url = "http://localhost:$port"
$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# 检查端口是否已在监听
$listening = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (-not $listening) {
    Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev", "--", "--port", "$port", "--strictPort" -WorkingDirectory $projectDir -WindowStyle Hidden
    # 等待服务就绪（最多 10 秒）
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 500
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            break
        }
    }
}

Start-Process $url
