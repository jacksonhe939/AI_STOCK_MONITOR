# StockPilot AI - 系统架构设计

## 系统架构图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           StockPilot AI System                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        外部数据源                                     │    │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │    │
│  │  │ Yahoo   │ │ Alpha   │ │ SEC     │ │ NewsAPI │ │ Options │       │    │
│  │  │ Finance │ │ Vantage │ │ EDGAR   │ │         │ │ Data    │       │    │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘       │    │
│  └───────┼──────────┼──────────┼──────────┼──────────┼─────────────────┘    │
│          │          │          │          │          │                      │
│          ▼          ▼          ▼          ▼          ▼                      │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                     Data Collection Layer                            │    │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐     │    │
│  │  │ Price Fetcher   │  │ News Collector  │  │ Insider Tracker │     │    │
│  │  │ (WebSocket)     │  │ (RSS + API)     │  │ (SEC Forms)     │     │    │
│  │  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘     │    │
│  └───────────┼────────────────────┼────────────────────┼───────────────┘    │
│              │                    │                    │                    │
│              ▼                    ▼                    ▼                    │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        Message Queue (Redis/BullMQ)                  │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        Processing Layer                              │    │
│  │                                                                       │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────┐  │    │
│  │  │ Technical   │  │ Sentiment   │  │ Signal      │  │ Recommend- │  │    │
│  │  │ Analysis    │  │ Analysis    │  │ Generator   │  │ ation Eng. │  │    │
│  │  │ Engine      │  │ (AI)        │  │ (AI)        │  │ (AI)       │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └────────────┘  │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                     Notification Layer                               │    │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐           │    │
│  │  │ Telegram Bot  │  │ Email Service │  │ Webhook Mgr   │           │    │
│  │  └───────────────┘  └───────────────┘  └───────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                          API Layer                                   │    │
│  │  ┌───────────────────────────┐  ┌───────────────────────────┐      │    │
│  │  │ REST API (Express/Fastify)│  │ WebSocket Server          │      │    │
│  │  └───────────────────────────┘  └───────────────────────────┘      │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                          Storage Layer                               │    │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐           │    │
│  │  │ PostgreSQL    │  │ Redis Cache   │  │ File Storage  │           │    │
│  │  │ (主数据库)     │  │ (缓存/队列)    │  │ (日志/报告)    │           │    │
│  │  └───────────────┘  └───────────────┘  └───────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 数据流

### 1. 实时监控流程
```
股票价格变化 → WebSocket 推送 → 技术分析引擎 
    → 检测突破/异常 → AI 分析 → 生成提醒 
    → 用户订阅匹配 → 发送通知 (Telegram/Email)
```

### 2. 新闻分析流程
```
新闻源 (NewsAPI/RSS) → 新闻采集器 → 去重/分类 
    → AI 情感分析 → 关联股票 → 影响评估 
    → 生成买卖建议 → 订阅用户 → 发送通知
```

### 3. 每日推荐流程
```
定时任务 (8:00 AM EST) → 扫描昨日新闻 + 技术指标 
    → AI 筛选 Top 候选 → 生成推荐报告 
    → 发送给所有订阅用户
```

## 数据库设计

### 用户表 (users)
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  telegram_chat_id VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(),
  settings JSONB  -- 用户配置
);
```

### 用户 API 配置表 (user_api_keys)
```sql
CREATE TABLE user_api_keys (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  provider VARCHAR(50),  -- 'yahoo', 'alpha_vantage', 'newsapi', etc.
  api_key VARCHAR(255) ENCRYPTED,
  is_active BOOLEAN DEFAULT true
);
```

### 股票订阅表 (stock_subscriptions)
```sql
CREATE TABLE stock_subscriptions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  symbol VARCHAR(10) NOT NULL,
  alert_types JSONB,  -- {'price_above': 100, 'price_below': 80, 'news': true}
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 提醒记录表 (alerts)
```sql
CREATE TABLE alerts (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  symbol VARCHAR(10),
  alert_type VARCHAR(50),  -- 'price', 'news', 'insider', 'recommendation'
  title VARCHAR(255),
  content TEXT,
  sent_at TIMESTAMP,
  channels JSONB  -- {'telegram': true, 'email': true}
);
```

## API 设计

### REST API 端点

```
# 股票相关
GET    /api/stocks/:symbol          - 获取股票信息
GET    /api/stocks/:symbol/news     - 获取相关新闻
GET    /api/stocks/:symbol/insiders - 获取内部交易
GET    /api/stocks/:symbol/analysis - 获取AI分析

# 用户相关
POST   /api/auth/register           - 注册
POST   /api/auth/login              - 登录
GET    /api/user/settings           - 获取设置
PUT    /api/user/settings           - 更新设置
PUT    /api/user/api-keys           - 配置API Key

# 订阅相关
GET    /api/subscriptions           - 获取订阅列表
POST   /api/subscriptions           - 添加订阅
DELETE /api/subscriptions/:id       - 删除订阅

# 提醒相关
GET    /api/alerts                  - 获取提醒历史
POST   /api/alerts/test             - 测试提醒

# 推荐
GET    /api/recommendations/daily   - 获取每日推荐
```

### WebSocket 事件

```
ws://server/realtime

Events:
- price_update: { symbol, price, change, volume }
- alert: { type, symbol, message }
- recommendation: { stocks: [...] }
```

## Telegram Bot 命令

```
/start          - 开始使用，绑定账户
/watch SYMBOL   - 添加股票监控
/unwatch SYMBOL - 取消监控
/alert SYMBOL PRICE - 设置价格提醒
/news SYMBOL    - 查看最新新闻
/analyze SYMBOL - AI分析
/recommend      - 获取今日推荐
/settings       - 配置设置
/help           - 帮助信息
```

## 部署架构

```yaml
# docker-compose.yml 结构
services:
  api:
    build: ./api
    ports: ["3000:3000"]
    depends_on: [postgres, redis]
  
  worker:
    build: ./worker
    depends_on: [postgres, redis]
  
  telegram-bot:
    build: ./bots/telegram
    depends_on: [api, redis]
  
  scheduler:
    build: ./scheduler
    depends_on: [redis]
  
  postgres:
    image: postgres:15
    volumes: ["pg_data:/var/lib/postgresql/data"]
  
  redis:
    image: redis:7
    volumes: ["redis_data:/data"]
```

## 用户 API 配置

用户可以配置以下 API Key：

| API | 用途 | 获取地址 |
|-----|------|----------|
| Yahoo Finance | 股票价格 | 免费 |
| Alpha Vantage | 备用数据源 | https://www.alphavantage.co/ |
| NewsAPI | 新闻数据 | https://newsapi.org/ |
| OpenAI / Z.AI | AI分析 | 用户自选 |
| Telegram Bot Token | 机器人通知 | @BotFather |
| SMTP | 邮件发送 | 用户邮箱服务 |

## 商用考虑

### 定价策略
- Free: 3 只股票监控，每日推荐
- Pro ($19/mo): 20 只股票，实时提醒，AI 分析
- Enterprise: API 访问，自定义集成

### 多租户
- 每个用户独立 API Key 配置
- 数据隔离
- 配额限制
