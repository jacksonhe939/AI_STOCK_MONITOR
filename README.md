# 🚀 StockPilot AI

> AI驱动的智能股票监控系统

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

## ✨ 功能特性

### 📊 实时监控
- 多股票实时价格追踪
- 自定义价格提醒
- 成交量异动检测

### 🤖 AI 分析
- 新闻情感分析
- 买卖信号生成
- 每日 Top 3 推荐股票

### 📰 新闻追踪
- 自动聚合相关新闻
- AI 生成影响评估
- 内部交易监控

### 🔔 智能提醒
- Telegram Bot 实时通知
- 邮件 HTML 报告
- Webhook 支持 (Slack/Discord)

### ⚙️ 商用支持
- 多用户系统
- 用户自定义 API Key
- 分层订阅计划

## 🏗️ 架构

```
stock-monitor/
├── packages/
│   ├── types/          # 共享类型定义
│   ├── api/            # REST API + WebSocket
│   ├── telegram-bot/   # Telegram 机器人
│   ├── worker/         # 后台任务处理
│   ├── data/           # 数据采集
│   ├── ai/             # AI 分析引擎
│   └── notification/   # 通知服务
├── docker-compose.yml
├── Dockerfile
└── package.json
```

## 🚀 快速开始

### 前置要求
- Node.js 20+
- Docker & Docker Compose
- pnpm (推荐) 或 npm

### 安装

```powershell
# 克隆项目
cd stock-monitor

# 运行初始化脚本
.\init.ps1 -Install

# 或手动安装
npm install
```

### 配置

编辑 `packages/api/.env`:

```env
# 数据库
DATABASE_URL="postgresql://postgres:password@localhost:5432/stockpilot"
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET=your-secret-key

# AI (选择一个)
ZAI_API_KEY=your-zai-key
# OPENAI_API_KEY=your-openai-key

# 数据源
ALPHA_VANTAGE_API_KEY=your-key
NEWS_API_KEY=your-key

# Telegram
TELEGRAM_BOT_TOKEN=your-bot-token

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

### 启动服务

```powershell
# 启动数据库
docker-compose up -d postgres redis

# 运行数据库迁移
npm run db:migrate

# 填充初始数据
npm run db:seed

# 启动开发服务器
npm run dev
```

### Docker 部署

```powershell
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

## 📖 API 文档

### 认证

```
POST /api/auth/register  # 注册
POST /api/auth/login     # 登录
GET  /api/auth/me        # 获取当前用户
```

### 股票

```
GET /api/stocks                    # 搜索股票
GET /api/stocks/:symbol            # 获取股票信息
GET /api/stocks/:symbol/news       # 获取相关新闻
GET /api/stocks/:symbol/insiders   # 获取内部交易
GET /api/stocks/:symbol/signals    # 获取AI信号
```

### 订阅

```
GET    /api/subscriptions      # 获取订阅列表
POST   /api/subscriptions      # 添加订阅
PUT    /api/subscriptions/:id  # 更新订阅
DELETE /api/subscriptions/:id  # 删除订阅
```

### 提醒

```
GET  /api/alerts           # 获取提醒历史
POST /api/alerts/:id/read  # 标记已读
```

### 推荐

```
GET /api/recommendations/daily   # 今日推荐
GET /api/recommendations/history # 历史推荐
```

## 🤖 Telegram 命令

```
/start          - 开始使用
/watch SYMBOL   - 添加监控
/unwatch SYMBOL - 取消监控
/list           - 查看监控列表
/alert SYMBOL PRICE - 设置价格提醒
/news SYMBOL    - 查看最新新闻
/analyze SYMBOL - AI 分析
/recommend      - 今日推荐
/help           - 帮助信息
```

## 📊 项目进度

| 模块 | 进度 | 状态 |
|------|------|------|
| 核心架构 | 100% | ✅ |
| 数据采集 | 80% | ✅ |
| AI 分析 | 100% | ✅ |
| 通知系统 | 100% | ✅ |
| 调度系统 | 100% | ✅ |
| REST API | 100% | ✅ |
| Telegram Bot | 100% | ✅ |
| Web Dashboard | 0% | ⏳ |

## 🛠️ 技术栈

- **后端**: Node.js, TypeScript, Fastify
- **数据库**: PostgreSQL, Redis
- **ORM**: Prisma
- **任务队列**: BullMQ
- **AI**: Z.AI GLM / OpenAI
- **通知**: Telegram Bot API, Nodemailer
- **部署**: Docker, Docker Compose

## 📝 开发

```powershell
# 运行测试
npm test

# 代码检查
npm run lint

# 构建
npm run build
```

## 📄 License

MIT License - 详见 [LICENSE](LICENSE)

---

**Built with ❤️ by StockPilot Team**
