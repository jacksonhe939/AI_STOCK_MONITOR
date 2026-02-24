# StockPilot 初始化脚本 (Windows PowerShell)
# 运行此脚本来设置开发环境

param(
    [switch]$Install,
    [switch]$Docker
)

$ErrorActionPreference = "Stop"

Write-Host @"
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🚀 StockPilot AI - 项目初始化                               ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
"@ -ForegroundColor Cyan

# 检查 Node.js
Write-Host "📋 检查 Node.js..." -ForegroundColor Yellow
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersion = node -v
    Write-Host "   ✅ Node.js: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "   ❌ Node.js 未安装" -ForegroundColor Red
    Write-Host "   请安装 Node.js 20+ : https://nodejs.org" -ForegroundColor Yellow
    exit 1
}

# 检查 pnpm (推荐) 或 npm
Write-Host "📋 检查包管理器..." -ForegroundColor Yellow
if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    $pm = "pnpm"
    $pmVersion = pnpm -v
    Write-Host "   ✅ pnpm: $pmVersion" -ForegroundColor Green
} else {
    $pm = "npm"
    $npmVersion = npm -v
    Write-Host "   ⚠️ pnpm 未安装，使用 npm: $npmVersion" -ForegroundColor Yellow
    Write-Host "   推荐安装 pnpm: npm i -g pnpm" -ForegroundColor Gray
}

# 检查 Docker
if ($Docker) {
    Write-Host "📋 检查 Docker..." -ForegroundColor Yellow
    if (Get-Command docker -ErrorAction SilentlyContinue) {
        $dockerVersion = docker --version
        Write-Host "   ✅ Docker: $dockerVersion" -ForegroundColor Green
    } else {
        Write-Host "   ❌ Docker 未安装" -ForegroundColor Red
        exit 1
    }
}

# 安装依赖
if ($Install) {
    Write-Host "`n📦 安装依赖..." -ForegroundColor Yellow
    
    Push-Location $PSScriptRoot
    
    if ($pm -eq "pnpm") {
        pnpm install
    } else {
        npm install
    }
    
    Write-Host "   ✅ 依赖安装完成" -ForegroundColor Green
    
    # 构建 types 包
    Write-Host "`n🔨 构建 @stockpilot/types..." -ForegroundColor Yellow
    if ($pm -eq "pnpm") {
        pnpm --filter @stockpilot/types build
    } else {
        npm run build -w @stockpilot/types
    }
    
    Pop-Location
}

# 复制环境变量模板
Write-Host "`n📝 配置环境变量..." -ForegroundColor Yellow
$envExample = Join-Path $PSScriptRoot "packages\api\.env.example"
$envFile = Join-Path $PSScriptRoot "packages\api\.env"

if (Test-Path $envExample) {
    if (-not (Test-Path $envFile)) {
        Copy-Item $envExample $envFile
        Write-Host "   ✅ 已创建 .env 文件，请编辑配置" -ForegroundColor Green
    } else {
        Write-Host "   ℹ️ .env 文件已存在" -ForegroundColor Gray
    }
}

# 完成
Write-Host @"

╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   ✅ 初始化完成！                                              ║
║                                                                ║
║   后续步骤:                                                    ║
║                                                                ║
║   1. 编辑 packages/api/.env 配置 API Keys                     ║
║   2. 运行数据库: docker-compose up -d postgres redis           ║
║   3. 运行迁移: npm run db:migrate                              ║
║   4. 启动开发: npm run dev                                     ║
║                                                                ║
║   或使用 Docker:                                               ║
║   docker-compose up -d                                         ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝

"@ -ForegroundColor Cyan
