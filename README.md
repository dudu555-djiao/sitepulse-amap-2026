# 舆策 · SitePulse AI — 城市商业选址与多维通勤等时圈空间智能决策副驾驶

> **2026 第二届高德空间智能开发者大赛（探图者计划）· V2 图师 · 形式 B 参赛作品**
>
> 基于 **高德开放平台 MCP Server / Skill / CLI / Web 服务 API / 高德地图唤端 URI** 构建的全栈空间智能商业选址决策沙盘。
>
> - **在线演示（HTTPS 零 Key 即开即用）**：[https://dudu555-djiao.github.io/sitepulse-amap-2026/](https://dudu555-djiao.github.io/sitepulse-amap-2026/)
> - **开源仓库（MIT License）**：[https://github.com/dudu555-djiao/sitepulse-amap-2026](https://github.com/dudu555-djiao/sitepulse-amap-2026)

---

## 核心亮点

- **零 Key 即时体验 + 一键切高德实时 API（零硬编码密钥）**
  - 默认内置 **上海、北京、杭州、深圳** 4 座核心城市真实 GCJ-02 坐标高精空间数据集与 4 大高频商业业态（**精品咖啡、24h 精品健身、社区宠物医疗、城市超充驿站**），评委打开即玩。
  - 在页面右上角点击「零Key演示模式」或通过 `.env` 配置自己的高德 Web 服务 Key（`VITE_AMAP_WEB_KEY` / `AMAP_API_KEY`），即刻无缝切换为**高德实时 POI 检索、步行路径规划、地理编码与实时气象 API**。
- **交互式 GIS 空间决策沙盘**
  - 支持缩放、拖拽平移、GCJ-02 实时坐标遥测与 9 类空间图层独立开关（5 分钟步行圈、15 分钟步行圈、15 分钟骑行圈、客流热力图、轨交步行接驳路线、地铁枢纽、竞品门店、核心办公楼群、高净值住宅区）。
- **科学空间量化引擎**
  - **Huff 空间引力模型（β=1.65）**：定量测算本品牌在 1km 商圈内的预期客流捕获份额与竞品分流风险。
  - **6 维 MCDM 实时权重调参**：客流潮汐、轨交可达、竞品蓝海、消费匹配、租金坪效、周边生态 6 维雷达实时重算并动态重排候选点位。
  - **24 小时工作日 vs 周末潮汐对比**：一眼识破 CBD “周末断崖陷阱”。
  - **单店财务 ROI 压力测试沙盘**：拖动客单价、毛利率、租金谈判折扣倍率、CAPEX 滑块，实时输出乐观 / 基准 / 保守三档静态回本周期与保本日单量。
- **可追溯 MCP 空间 AI 副驾驶**
  - 内置自然语言多轮交互副驾驶，每次分析均透明展示调用的高德 MCP 工具链（`maps_geo`、`maps_around_search`、`maps_direction_walking`、`maps_direction_bicycling`、`maps_distance`、`maps_weather`）、参数与延迟。
- **全链路闭环交付：HTML 交互报告 + 高德地图一键踩点 + MCP / Skill / CLI 套件**
  - 一键导出离线可交互的独立 HTML 决策报告；每个候选点位直连高德地图唤端导航（`uri.amap.com/marker`）。

---

## 目录结构

```text
amap-spatial-contest-2026/
├── index.html                           # Vite 入口
├── src/
│   ├── data/demoDatasets.ts             # 北上杭深真实 GCJ-02 坐标多维空间数据集 & 4 大商业业态模型
│   ├── services/
│   │   ├── spatialEngine.ts             # Haversine、路网阻抗等时圈、Huff 引力模型、6维 MCDM 与财务模拟器
│   │   ├── amapClient.ts                # 双模高德 Web API / MCP 适配器（实时 API + 零 Key 演示回退）
│   │   ├── copilotAgent.ts              # 空间智能 AI 副驾驶与可追溯 MCP 工具链执行器
│   │   └── reportExporter.ts            # 自包含可交互 HTML 商业选址报告生成器
│   └── components/                      # 顶栏、GIS 沙盘、候选排行、4 Tab 分析检视器、副驾驶抽屉、Key 配置弹窗
├── mcp/
│   ├── amap-mcp-config.json             # Cursor / Trae / Claude 即插即用高德 MCP Server 配置
│   └── amap-spatial-server.mjs          # 本地 stdio JSON-RPC MCP Bridge（含 --self-test 自检）
├── skills/
│   └── amap-site-intelligence/SKILL.md  # 可复用高德商业选址 Agent Skill
├── cli/
│   └── sitepulse.mjs                    # 命令行空间选址评估与独立 HTML 报告生成器
├── PROPOSAL_FORM_B.md                   # 形式 B《作品方案文档》（严格对齐官方 4 大章节，可直接转 PDF 提交）
└── RULES_AND_PLAN.md                    # 已核验的官方赛制、报名链接、V1 3 分钟通关脚本与 V2 提交清单
```

---

## 快速启动

### 1. 运行 Web 空间决策沙盘

```bash
npm install
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。如需构建生产静态包（可直接部署至 Vercel / GitHub Pages / 魔搭创空间）：

```bash
npm run build
npm run preview
```

### 2. 启用高德开放平台实时 API（可选）

复制 `.env.example` 为 `.env` 并填入您在 [高德开放平台](https://console.amap.com/dev/key/app) 申请的 **Web 服务 Key**：

```bash
cp .env.example .env
# 在 .env 中设置 VITE_AMAP_WEB_KEY=你的Key（切勿将真实 Key 提交至仓库）
```

或者直接在 Web 界面右上角点击 **「零Key演示模式」**，在弹窗中填入 Key 并点击「测试连通」即可实时切换（仅保存在本地浏览器 `localStorage`）。

### 3. 运行配套高德 MCP Bridge 自检与 CLI 报告生成器

```bash
# 1) 验证 MCP Server 工具链（支持环境变量 AMAP_API_KEY 切换实时模式）
npm run mcp:check

# 2) 使用 CLI 输出结构化 JSON 选址结果
npm run cli:analyze

# 3) 使用 CLI 一键生成独立 HTML 空间选址报告
npm run cli:report
# 也可自定义城市与业态：
node cli/sitepulse.mjs --city hangzhou --vertical boutique_fitness --out reports/hangzhou-fitness.html
```

---

## 赛事相关文档

- 官方规则、报名链接与 12 月 27 日前冲刺清单：[RULES_AND_PLAN.md](./RULES_AND_PLAN.md)
- 形式 B《作品方案文档》正式稿：[PROPOSAL_FORM_B.md](./PROPOSAL_FORM_B.md)
- 可复用 Agent Skill 定义：[skills/amap-site-intelligence/SKILL.md](./skills/amap-site-intelligence/SKILL.md)
