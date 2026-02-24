# StockPilot AI - 开发指南

## 项目结构

```
stock-monitor/
├── packages/
│   ├── types/              # 共享 TypeScript 类型
│   │   └── src/index.ts
│   │
│   ├── api/                # REST API 服务
│   │   ├── src/
│   │   │   ├── index.ts    # 入口
│   │   │   ├── db.ts       # Prisma 客户端
│   │   │   ├── auth.ts     # 认证服务
│   │   │   └── routes.ts   # API 路由
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   └── .env
│   │
│   ├── telegram-bot/       # Telegram 机器人
│   │   └── src/index.ts
│   │
│   ├── worker/             # 后台任务处理
│   │   └── src/index.ts
│   │
│   ├── data/               # 数据采集
│   │   └── src/index.ts
│   │
│   ├── ai/                 # AI 分析
│   │   └── src/index.ts
│   │
│   └── notification/       # 通知服务
│       └── src/index.ts
│
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
├── README.md
├── ARCHITECTURE.md
├── feature_list.json
├── progress.md
└── init.ps1
```

## 开发流程

### 1. 环境设置

```powershell
# 安装依赖
npm install

# 构建类型包
npm run build -w @stockpilot/types

# 配置环境变量
cp packages/api/.env.example packages/api/.env
# 编辑 .env 文件
```

### 2. 数据库

```powershell
# 启动 PostgreSQL
docker-compose up -d postgres redis

# 生成 Prisma 客户端
npm run db:generate -w @stockpilot/api

# 运行迁移
npm run db:migrate -w @stockpilot/api

# 填充数据
npm run db:seed -w @stockpilot/api
```

### 3. 开发

```powershell
# 启动 API
npm run dev:api

# 启动 Telegram Bot
npm run dev:bot

# 启动 Worker
npm run dev:worker

# 或同时启动
npm run dev
```

## 代码规范

### TypeScript
- 使用 strict 模式
- 所有函数必须有返回类型
- 避免使用 `any`

### 命名规范
- 文件: kebab-case
- 类: PascalCase
- 函数/变量: camelCase
- 常量: UPPER_SNAKE_CASE
- 接口: PascalCase (不加 I 前缀)

### Git 提交
```
feat: 添加新功能
fix: 修复 bug
docs: 文档更新
refactor: 代码重构
test: 测试相关
chore: 构建配置
```

## 添加新功能

### 1. 添加新数据源

在 `packages/data/src/index.ts` 中添加:

```typescript
export class NewDataProvider {
  async fetchData(symbol: string) {
    // 实现
  }
}
```

### 2. 添加新 API 路由

在 `packages/api/src/routes.ts` 中添加:

```typescript
export async function newRoutes(app: FastifyInstance) {
  app.get('/api/new-endpoint', async (request, reply) => {
    // 实现
  });
}
```

### 3. 添加新的通知渠道

在 `packages/notification/src/index.ts` 中添加:

```typescript
export class NewNotificationService {
  async send(to: string, message: string) {
    // 实现
  }
}
```

## 测试

```powershell
# 运行所有测试
npm test

# 运行特定包测试
npm test -w @stockpilot/api
```

## 部署

### Docker

```powershell
# 构建镜像
docker build -t stockpilot-api .

# 运行容器
docker run -p 3000:3000 stockpilot-api
```

### Docker Compose

```powershell
# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止
docker-compose down
```

## 故障排除

### 常见问题

1. **Prisma 连接失败**
   - 检查 DATABASE_URL
   - 确保 PostgreSQL 运行中

2. **Telegram Bot 无响应**
   - 检查 TELEGRAM_BOT_TOKEN
   - 确认 Bot 未被禁用

3. **AI 分析失败**
   - 检查 API Key 配置
   - 确认 API 额度

## 监控

```powershell
# 查看 Prisma Studio
npm run db:studio -w @stockpilot/api

# 查看 Redis
redis-cli
> KEYS *
```

## 贡献

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request
