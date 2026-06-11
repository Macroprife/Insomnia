# 深层梦呓 (Oneironaut)

AI驱动的文字肉鸽游戏。

## 快速开始

### 1. 配置 API Key

```bash
cp .env.example .env
# 编辑 .env，填入你的 DeepSeek API Key
```

### 2. 启动后端

```bash
npm install
npm run dev
# 服务器运行在 http://localhost:3001
```

### 3. 启动前端

```bash
cd client
npm install
npm run dev
# 前端运行在 http://localhost:5173
```

### 4. 开始游戏

打开 http://localhost:5173

## 项目结构

```
oneironaut/
├── server/              # 后端
│   ├── index.js         # Express 入口
│   ├── routes/
│   │   └── game.js      # API 路由
│   └── services/
│       ├── stateMachine.js   # 游戏状态机
│       ├── aiGateway.js      # AI 网关
│       ├── judgeEngine.js    # 暗骰判定引擎
│       └── gameEngine.js     # 游戏引擎（核心逻辑）
├── client/              # Vue 3 前端
│   ├── src/
│   │   ├── App.vue      # 主组件
│   │   ├── style.css    # 梦境风格主题
│   │   └── main.js
│   └── index.html
└── .env.example
```

## 核心机制

- **清醒值 (Lucidity)** — 生命值，归零时惊醒
- **想象力 (Imagination)** — 魔法值，用于创造
- **认知碎片 (Cognition)** — 货币，用于升级
- **暗骰系统** — d20 骰子判定，AI 只负责描述
