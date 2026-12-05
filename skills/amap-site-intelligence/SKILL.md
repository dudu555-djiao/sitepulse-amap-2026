---
name: amap-site-intelligence
description: 使用高德开放平台 MCP Server（maps_geo、maps_around_search、maps_direction_walking、maps_distance、maps_weather）与 SitePulse CLI 执行商业选址、通勤等时圈与 Huff 引力财务决策分析，并输出可交互 HTML 评估报告。
---

# 高德空间智能商业选址 Skill（SitePulse AI）

当用户要求评估城市商业开店选址、对比商圈候选铺位、测算 15 分钟步行/骑行通勤等时圈或评估竞品分流与回本周期时，严格按以下 4 步空间推理工作流执行：

## Step 1：明确城市、业态与候选坐标
1. 识别目标城市（支持 `shanghai` / `beijing` / `hangzhou` / `shenzhen` 或全国任意高德城市）与目标业态（`specialty_coffee` / `boutique_fitness` / `pet_hospital` / `ev_supercharge`）。
2. 如用户给出自然语言门牌地址，先调用高德 MCP `maps_geo` 将地址转换为 GCJ-02 经纬度。

## Step 2：执行高德多维空间取数链
对每个候选点位依次调用以下高德 MCP 工具（若环境未配置 `AMAP_API_KEY`，自动回退至 SitePulse 内置高精空间数据集并明确标注模式）：
- `maps_around_search`：检索半径 1000m 内同业态竞品与 1200m 内地铁站 POI（`types=150500`）
- `maps_direction_walking`：实测候选点位至最近地铁出入口的实际步行距离与分钟数
- `maps_weather`：获取目标城市实时气象基线，辅助评估季节与外摆影响

## Step 3：运行 Huff 引力模型 + 6 维 MCDM + 财务压力测试
通过配套 CLI 一键完成量化打分与报告生成：

```bash
node cli/sitepulse.mjs \
  --city shanghai \
  --vertical specialty_coffee \
  --out reports/shanghai-coffee-report.html
```

或输出结构化 JSON 供下游 Agent 消费：

```bash
node cli/sitepulse.mjs --city shanghai --vertical specialty_coffee --json
```

## Step 4：交付可追溯的决策结论
回复必须包含：
1. 综合评分 Top 1 首推点位及 6 维得分（客流潮汐、轨交可达、竞品蓝海、消费匹配、租金坪效、周边生态）
2. Huff 引力预期市场份额与竞品分流风险
3. 基准/保守三档静态回本周期测算与盈亏平衡日单量
4. 高德地图一键实地导航链接（`https://uri.amap.com/marker?...`）及已生成的独立 HTML 报告路径
