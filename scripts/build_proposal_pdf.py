#!/usr/bin/env python3
"""
Render PROPOSAL_FORM_B.md into a print-ready A4 PDF using headless Chromium (Playwright)
with crisp macOS CJK typography (PingFang SC / Hiragino Sans GB), running header/footer,
and clean styling suitable for 2026 Amap Spatial Intelligence Contest (Form B) submission.
"""

from __future__ import annotations

import html
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SRC_MD = ROOT / "PROPOSAL_FORM_B.md"
OUT_DIR = ROOT / "deliverables"
OUT_PDF = OUT_DIR / "舆策SitePulseAI_作品方案文档_郭涛.pdf"

REPO_URL = "https://github.com/dudu555-djiao/sitepulse-amap-2026"
DEMO_URL = "https://dudu555-djiao.github.io/sitepulse-amap-2026/"


def inline_md(text: str) -> str:
    escaped = html.escape(text)
    # Inline code
    escaped = re.sub(r"`([^`]+)`", r"<code>\1</code>", escaped)
    # Bold
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    # Links
    escaped = re.sub(
        r"\[([^\]]+)\]\((https?://[^)]+)\)",
        r'<a href="\2">\1</a>',
        escaped,
    )
    return escaped


def render_arch_diagram() -> str:
    return """
    <div class="arch-box">
      <div class="arch-title">系统四层解耦技术架构（SitePulse AI Spatial Architecture）</div>
      <div class="arch-layer l1">
        <div class="arch-badge">L4 展现与交互层</div>
        <div class="arch-body">
          <div class="arch-sub">React 19 + TypeScript + Vite + Tailwind CSS + SVG GIS 引擎</div>
          <ul>
            <li>交互式空间沙盘：缩放 / 平移 / 5m &amp; 15m 步行与骑行等时圈 / 客流热力图 / 轨交接驳连线</li>
            <li>6 维雷达与权重实时调参 / 24h 工作日 vs 周末潮汐 / 财务三档压力测试 / 多点位 PK 台</li>
            <li>自然语言空间 AI 副驾驶 + MCP 工具调用追踪器 + 离线可交互 HTML 报告导出器</li>
          </ul>
        </div>
      </div>
      <div class="arch-arrow">▼</div>
      <div class="arch-layer l2">
        <div class="arch-badge">L3 空间计算与智能推理层</div>
        <div class="arch-body">
          <div class="arch-sub">Spatial Engine &amp; Copilot Agent</div>
          <ul>
            <li>Haversine 球面测距 + 城市路网阻抗多边形等时圈构建</li>
            <li>Huff 空间引力分流模型（β=1.65，计算客流捕获份额与竞品分流风险指数）</li>
            <li>6 维 MCDM 动态加权引擎 + 乐观 / 基准 / 保守三档静态回本模拟器</li>
          </ul>
        </div>
      </div>
      <div class="arch-arrow">▼</div>
      <div class="arch-layer l3">
        <div class="arch-badge">L2 高德空间能力适配层</div>
        <div class="arch-body">
          <div class="arch-sub">Dual-Mode Amap MCP / REST / CLI / Skill</div>
          <ul>
            <li>官方高德 MCP Server（Streamable HTTP &amp; <code>@amap/amap-maps-mcp-server</code>）</li>
            <li>本地 MCP Bridge（<code>mcp/amap-spatial-server.mjs</code>，支持 stdio JSON-RPC &amp; 自检）</li>
            <li>命令行报告生成器（<code>cli/sitepulse.mjs</code>）&amp; 行业 Agent Skill（<code>SKILL.md</code>）</li>
          </ul>
        </div>
      </div>
      <div class="arch-arrow">▼</div>
      <div class="arch-layer l4">
        <div class="arch-badge">L1 数据与服务底座</div>
        <div class="arch-body">
          <div class="arch-sub">高德开放平台 Web API v3 / 高德 MCP Server / 专属地图唤端 URI（uri.amap.com）</div>
        </div>
      </div>
    </div>
    """


def md_to_html(md_text: str) -> str:
    lines = md_text.splitlines()
    out: list[str] = []
    i = 0
    n = len(lines)
    in_ul = False
    in_ol = False

    def close_lists() -> None:
        nonlocal in_ul, in_ol
        if in_ul:
            out.append("</ul>")
            in_ul = False
        if in_ol:
            out.append("</ol>")
            in_ol = False

    while i < n:
        line = lines[i]
        stripped = line.strip()

        # Skip top H1 and blockquote since we render a rich executive header block
        if i == 0 and stripped.startswith("# "):
            i += 1
            continue
        if i <= 4 and stripped.startswith("> "):
            i += 1
            continue
        if stripped == "---":
            close_lists()
            if i > 6:
                out.append('<hr class="section-divider" />')
            i += 1
            continue

        # Code fence (architecture block)
        if stripped.startswith("```"):
            close_lists()
            code_lines: list[str] = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            i += 1  # consume closing ```
            raw_code = "\n".join(code_lines)
            if "展现与交互层" in raw_code and "高德空间能力适配层" in raw_code:
                out.append(render_arch_diagram())
            else:
                out.append(f"<pre><code>{html.escape(raw_code)}</code></pre>")
            continue

        # Table
        if stripped.startswith("|") and i + 1 < n and re.match(r"^\|\s*:?---", lines[i + 1].strip()):
            close_lists()
            headers = [c.strip() for c in stripped.strip("|").split("|")]
            i += 2  # skip header + separator
            rows: list[list[str]] = []
            while i < n and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                rows.append(cells)
                i += 1
            out.append('<div class="table-wrap"><table><thead><tr>')
            for h in headers:
                out.append(f"<th>{inline_md(h)}</th>")
            out.append("</tr></thead><tbody>")
            for row in rows:
                out.append("<tr>")
                for idx, cell in enumerate(row):
                    cls = ' class="col-idx"' if idx == 0 else ""
                    out.append(f"<td{cls}>{inline_md(cell)}</td>")
                out.append("</tr>")
            out.append("</tbody></table></div>")
            continue

        # Headings
        if stripped.startswith("## "):
            close_lists()
            out.append(f"<h2>{inline_md(stripped[3:])}</h2>")
            i += 1
            continue
        if stripped.startswith("### "):
            close_lists()
            out.append(f"<h3>{inline_md(stripped[4:])}</h3>")
            i += 1
            continue

        # Unordered list
        if stripped.startswith("- "):
            if in_ol:
                out.append("</ol>")
                in_ol = False
            if not in_ul:
                out.append("<ul>")
                in_ul = True
            out.append(f"<li>{inline_md(stripped[2:])}</li>")
            i += 1
            continue

        # Ordered list
        m_ol = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if m_ol:
            if in_ul:
                out.append("</ul>")
                in_ul = False
            if not in_ol:
                out.append("<ol>")
                in_ol = True
            out.append(f"<li>{inline_md(m_ol.group(2))}</li>")
            i += 1
            continue

        # Empty line
        if not stripped:
            close_lists()
            i += 1
            continue

        # Paragraph
        close_lists()
        out.append(f"<p>{inline_md(stripped)}</p>")
        i += 1

    close_lists()
    return "\n".join(out)


def build_html(body_html: str) -> str:
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>舆策 · SitePulse AI — 作品方案文档（形式 B）</title>
  <style>
    @page {{
      size: A4;
      margin: 18mm 16mm 18mm 16mm;
    }}
    * {{
      box-sizing: border-box;
    }}
    body {{
      margin: 0;
      padding: 0;
      font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 10pt;
      line-height: 1.68;
      color: #1e293b;
      background: #ffffff;
      -webkit-font-smoothing: antialiased;
    }}
    .hero {{
      background: linear-gradient(135deg, #0b162c 0%, #0f294a 58%, #0e4a6e 100%);
      color: #ffffff;
      border-radius: 12px;
      padding: 22px 24px 20px 24px;
      margin-bottom: 18px;
      border: 1px solid #1e3a5f;
    }}
    .hero-badge {{
      display: inline-block;
      font-size: 8.2pt;
      font-weight: 600;
      letter-spacing: 0.4px;
      color: #67e8f9;
      background: rgba(34, 211, 238, 0.14);
      border: 1px solid rgba(34, 211, 238, 0.38);
      padding: 3px 10px;
      border-radius: 999px;
      margin-bottom: 10px;
    }}
    .hero h1 {{
      margin: 0 0 6px 0;
      font-size: 17.5pt;
      line-height: 1.3;
      font-weight: 700;
      color: #ffffff;
      letter-spacing: -0.2px;
    }}
    .hero-sub {{
      margin: 0 0 14px 0;
      font-size: 10pt;
      color: #cbd5e1;
      line-height: 1.5;
    }}
    .meta-grid {{
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px 14px;
      border-top: 1px solid rgba(148, 163, 184, 0.28);
      padding-top: 11px;
      font-size: 8.5pt;
    }}
    .meta-item {{
      color: #e2e8f0;
    }}
    .meta-item.full {{
      grid-column: 1 / -1;
    }}
    .meta-label {{
      color: #7dd3fc;
      font-weight: 600;
      margin-right: 4px;
    }}
    .meta-item a {{
      color: #f8fafc;
      text-decoration: none;
      border-bottom: 1px dotted rgba(125, 211, 252, 0.7);
    }}
    h2 {{
      font-size: 13pt;
      font-weight: 700;
      color: #0f172a;
      margin: 18px 0 9px 0;
      padding: 5px 11px;
      background: #f0f9ff;
      border-left: 4px solid #0284c7;
      border-radius: 0 6px 6px 0;
      break-after: avoid;
      page-break-after: avoid;
    }}
    h3 {{
      font-size: 10.6pt;
      font-weight: 700;
      color: #0369a1;
      margin: 13px 0 5px 0;
      break-after: avoid;
      page-break-after: avoid;
    }}
    p {{
      margin: 0 0 8px 0;
      text-align: justify;
    }}
    ul, ol {{
      margin: 4px 0 10px 0;
      padding-left: 20px;
    }}
    li {{
      margin-bottom: 5px;
      text-align: justify;
    }}
    strong {{
      color: #0f172a;
      font-weight: 700;
    }}
    code {{
      font-family: "SF Mono", "Menlo", "Monaco", "PingFang SC", monospace;
      font-size: 8.6pt;
      background: #f1f5f9;
      color: #0f4c81;
      padding: 1px 4px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }}
    hr.section-divider {{
      border: none;
      border-top: 1px dashed #cbd5e1;
      margin: 14px 0 6px 0;
    }}
    .arch-box {{
      margin: 12px 0 14px 0;
      padding: 13px 14px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }}
    .arch-title {{
      font-size: 9.5pt;
      font-weight: 700;
      color: #0f172a;
      text-align: center;
      margin-bottom: 10px;
      letter-spacing: 0.3px;
    }}
    .arch-layer {{
      display: flex;
      gap: 10px;
      align-items: stretch;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      padding: 8px 10px;
    }}
    .arch-layer.l1 {{ border-left: 4px solid #0284c7; }}
    .arch-layer.l2 {{ border-left: 4px solid #0d9488; }}
    .arch-layer.l3 {{ border-left: 4px solid #4f46e5; }}
    .arch-layer.l4 {{ border-left: 4px solid #0f172a; background: #f1f5f9; }}
    .arch-badge {{
      flex: 0 0 144px;
      font-size: 8.5pt;
      font-weight: 700;
      color: #0f172a;
      display: flex;
      align-items: center;
      border-right: 1px solid #e2e8f0;
      padding-right: 8px;
    }}
    .arch-body {{
      flex: 1;
      font-size: 8.6pt;
      line-height: 1.5;
    }}
    .arch-sub {{
      font-weight: 700;
      color: #0369a1;
      margin-bottom: 3px;
    }}
    .arch-body ul {{
      margin: 2px 0 0 0;
      padding-left: 15px;
    }}
    .arch-body li {{
      margin-bottom: 2px;
      text-align: left;
    }}
    .arch-arrow {{
      text-align: center;
      color: #0284c7;
      font-size: 9pt;
      line-height: 1.25;
      margin: 2px 0;
    }}
    .table-wrap {{
      margin: 10px 0 12px 0;
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      font-size: 8.6pt;
      line-height: 1.52;
    }}
    thead {{
      display: table-header-group;
    }}
    tr {{
      break-inside: avoid;
      page-break-inside: avoid;
    }}
    th {{
      background: #0f294a;
      color: #ffffff;
      font-weight: 600;
      text-align: left;
      padding: 7px 8px;
      border: 1px solid #0f294a;
    }}
    td {{
      padding: 6.5px 8px;
      border: 1px solid #cbd5e1;
      vertical-align: top;
      color: #1e293b;
    }}
    tbody tr:nth-child(even) {{
      background: #f8fafc;
    }}
    td.col-idx {{
      text-align: center;
      width: 34px;
      font-weight: 700;
      color: #0369a1;
    }}
    .footer-sign {{
      margin-top: 16px;
      padding: 10px 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      font-size: 8.3pt;
      color: #475569;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }}
    .footer-date {{
      white-space: nowrap;
      font-weight: 600;
      color: #334155;
    }}
  </style>
</head>
<body>
  <div class="hero">
    <div class="hero-badge">2026 第二届高德空间智能开发者大赛（探图者计划）· V2 图师 · 形式 B</div>
    <h1>舆策 · SitePulse AI — 作品方案文档</h1>
    <div class="hero-sub">基于高德空间智能（MCP Server / Skill / CLI / Web 服务 API）的城市商业选址与多维通勤等时圈决策副驾驶</div>
    <div class="meta-grid">
      <div class="meta-item"><span class="meta-label">申报人：</span>郭涛（个人参赛）</div>
      <div class="meta-item"><span class="meta-label">作品形式：</span>形式 B（使用高德 AI 能力的应用）</div>
      <div class="meta-item full"><span class="meta-label">在线演示：</span><a href="{DEMO_URL}">{DEMO_URL}</a></div>
      <div class="meta-item full"><span class="meta-label">开源仓库：</span><a href="{REPO_URL}">{REPO_URL}</a></div>
    </div>
  </div>

  {body_html}

  <div class="footer-sign">
    <div><strong>舆策 · SitePulse AI</strong> ｜ MIT License ｜ 零硬编码密钥（支持零 Key 演示与高德实时 API 无缝切换）</div>
    <div class="footer-date">2026 年 12 月</div>
  </div>
</body>
</html>
"""


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    md_text = SRC_MD.read_text(encoding="utf-8")
    body_html = md_to_html(md_text)
    full_html = build_html(body_html)

    header_tpl = (
        '<div style="width:100%;font-family:PingFang SC,Hiragino Sans GB,sans-serif;'
        'font-size:7.5pt;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;'
        'border-bottom:0.5px solid #e2e8f0;padding-bottom:3px;">'
        '<span>舆策 · SitePulse AI｜作品方案文档（形式 B）</span>'
        '<span>2026 第二届高德空间智能开发者大赛（探图者计划）</span>'
        '</div>'
    )
    footer_tpl = (
        '<div style="width:100%;font-family:PingFang SC,Hiragino Sans GB,sans-serif;'
        'font-size:7.5pt;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;'
        'border-top:0.5px solid #e2e8f0;padding-top:3px;">'
        f'<span>在线演示：{DEMO_URL}</span>'
        '<span>第 <span class="pageNumber"></span> 页 / 共 <span class="totalPages"></span> 页</span>'
        '</div>'
    )

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.set_content(full_html, wait_until="networkidle")
        page.pdf(
            path=str(OUT_PDF),
            format="A4",
            print_background=True,
            display_header_footer=True,
            header_template=header_tpl,
            footer_template=footer_tpl,
            margin={"top": "18mm", "bottom": "18mm", "left": "16mm", "right": "16mm"},
        )
        browser.close()

    print(f"PDF generated: {OUT_PDF} ({OUT_PDF.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
