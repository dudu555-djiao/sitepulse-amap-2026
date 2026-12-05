#!/usr/bin/env python3
"""
Record a smooth ~70-80s 1080P H.264 MP4 walkthrough video of the LIVE deployed
「舆策 · SitePulse AI」 web app (https://dudu555-djiao.github.io/sitepulse-amap-2026/)
using Playwright + ffmpeg.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "deliverables"
OUT_MP4 = OUT_DIR / "舆策SitePulseAI_实机演示_1080P.mp4"
LIVE_URL = "https://dudu555-djiao.github.io/sitepulse-amap-2026/"

OVERLAY_JS = """
() => {
  if (document.getElementById('sp-demo-hud')) return;
  const style = document.createElement('style');
  style.textContent = `
    #sp-demo-cursor {
      position: fixed;
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      border: 2.5px solid #22d3ee;
      background: rgba(34, 211, 238, 0.22);
      box-shadow: 0 0 16px rgba(34, 211, 238, 0.75);
      pointer-events: none;
      z-index: 999999;
      transform: translate(-50%, -50%) scale(1);
      transition: left 0.42s cubic-bezier(0.22, 1, 0.36, 1), top 0.42s cubic-bezier(0.22, 1, 0.36, 1), transform 0.16s ease;
      left: 960px;
      top: 540px;
    }
    #sp-demo-cursor.clicking {
      transform: translate(-50%, -50%) scale(0.72);
      background: rgba(56, 189, 248, 0.55);
    }
    #sp-demo-hud {
      position: fixed;
      bottom: 22px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 999998;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 18px;
      border-radius: 9999px;
      background: rgba(7, 13, 25, 0.88);
      border: 1px solid rgba(34, 211, 238, 0.48);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(10px);
      color: #f1f5f9;
      font-family: "PingFang SC", "Hiragino Sans GB", sans-serif;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.2px;
      pointer-events: none;
      white-space: nowrap;
      transition: opacity 0.25s ease;
    }
    #sp-demo-hud .badge {
      background: linear-gradient(90deg, #06b6d4, #0284c7);
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 700;
      padding: 2px 9px;
      border-radius: 9999px;
    }
  `;
  document.head.appendChild(style);
  const cursor = document.createElement('div');
  cursor.id = 'sp-demo-cursor';
  document.body.appendChild(cursor);

  const hud = document.createElement('div');
  hud.id = 'sp-demo-hud';
  hud.innerHTML = '<span class="badge" id="sp-hud-step">01</span><span id="sp-hud-text">舆策 · SitePulse AI — 高德空间智能商业选址决策沙盘</span>';
  document.body.appendChild(hud);
}
"""


def set_caption(page: Page, step: str, text: str) -> None:
    page.evaluate(
        """([s, t]) => {
          const sb = document.getElementById('sp-hud-step');
          const st = document.getElementById('sp-hud-text');
          if (sb) sb.textContent = s;
          if (st) st.textContent = t;
        }""",
        [step, text],
    )


def move_cursor_to(page: Page, x: float, y: float, wait_ms: int = 480) -> None:
    page.evaluate(
        """([x, y]) => {
          const c = document.getElementById('sp-demo-cursor');
          if (c) { c.style.left = x + 'px'; c.style.top = y + 'px'; }
        }""",
        [x, y],
    )
    page.mouse.move(x, y, steps=12)
    page.wait_for_timeout(wait_ms)


def smooth_click(page: Page, locator, pause_after_ms: int = 1200) -> None:
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    if box:
        cx = box["x"] + box["width"] / 2
        cy = box["y"] + box["height"] / 2
        move_cursor_to(page, cx, cy, wait_ms=420)
        page.evaluate(
            "() => { const c = document.getElementById('sp-demo-cursor'); if (c) c.classList.add('clicking'); }"
        )
        locator.click()
        page.wait_for_timeout(160)
        page.evaluate(
            "() => { const c = document.getElementById('sp-demo-cursor'); if (c) c.classList.remove('clicking'); }"
        )
    else:
        locator.click()
    page.wait_for_timeout(pause_after_ms)


def set_range_smooth(page: Page, locator, value: str, pause_after_ms: int = 1100) -> None:
    locator.scroll_into_view_if_needed()
    box = locator.bounding_box()
    if box:
        move_cursor_to(page, box["x"] + box["width"] * 0.65, box["y"] + box["height"] / 2, wait_ms=380)
    locator.fill(value)
    locator.dispatch_event("input")
    locator.dispatch_event("change")
    page.wait_for_timeout(pause_after_ms)


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    tmp_dir = Path(tempfile.mkdtemp(prefix="sitepulse-rec-"))
    console_errors: list[str] = []
    page_errors: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            context = browser.new_context(
                viewport={"width": 1920, "height": 1080},
                record_video_dir=str(tmp_dir),
                record_video_size={"width": 1920, "height": 1080},
                accept_downloads=True,
                device_scale_factor=1,
            )
            page = context.new_page()
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))

            # 1. Load live GitHub Pages deployment
            page.goto(LIVE_URL, wait_until="networkidle", timeout=30000)
            page.wait_for_timeout(800)
            page.evaluate(OVERLAY_JS)
            set_caption(page, "01 · 空间沙盘总览", "在线实机运行 · 上海精品咖啡多维商业选址与 5m/15m 通勤等时圈")
            page.wait_for_timeout(4200)

            # 2. Switch candidate sites & interact with GIS map + isochrone layers
            set_caption(page, "02 · 等时圈与GIS交互", "切换候选铺位：实时重算 GCJ-02 遥测坐标、步行/骑行等时圈与轨交接驳")
            smooth_click(page, page.locator("text=前滩太古里北翼").first, pause_after_ms=2200)
            smooth_click(page, page.locator("text=静安寺·常德路").first, pause_after_ms=2000)
            smooth_click(page, page.locator("text=徐汇西岸·模速空间").first, pause_after_ms=1800)

            # Open map layers popover & toggle isochrone / heatmap + zoom
            set_caption(page, "02 · 9大空间图层控制", "独立开关 5m/15m 步行圈、15m 骑行圈、客流热力图与地图缩放拖拽")
            smooth_click(page, page.get_by_role("button", name="图层"), pause_after_ms=1000)
            smooth_click(page, page.get_by_role("button", name="15分钟骑行圈"), pause_after_ms=900)
            smooth_click(page, page.get_by_role("button", name="15分钟骑行圈"), pause_after_ms=900)
            smooth_click(page, page.get_by_role("button", name="客流密度热力"), pause_after_ms=900)
            smooth_click(page, page.get_by_role("button", name="客流密度热力"), pause_after_ms=900)
            smooth_click(page, page.get_by_role("button", name="图层"), pause_after_ms=600)

            # Zoom in + pan + reset view
            smooth_click(page, page.locator("button[title='放大地图']"), pause_after_ms=900)
            smooth_click(page, page.locator("button[title='放大地图']"), pause_after_ms=1100)
            smooth_click(page, page.locator("button[title='重置视角']"), pause_after_ms=1000)

            # 3. Four Analytics Inspector Tabs
            set_caption(page, "03 · 6维MCDM实时调参", "拖动决策权重滑块，动态重算综合空间分与候选点位排名")
            sliders = page.locator("aside input[type='range']")
            if sliders.count() >= 5:
                set_range_smooth(page, sliders.nth(4), "35", pause_after_ms=1500)
                set_range_smooth(page, sliders.nth(2), "30", pause_after_ms=1400)
                smooth_click(page, page.get_by_role("button", name="恢复默认"), pause_after_ms=1000)

            set_caption(page, "03 · 24h潮汐与Huff引力", "对比工作日 vs 周末客流潮汐，量化 Huff 模型客流捕获份额与分流风险")
            smooth_click(page, page.get_by_role("button", name="潮汐竞品"), pause_after_ms=3600)

            set_caption(page, "03 · 单店财务压力测试", "实时调节客单价、毛利率与租金议价倍率，输出乐观/基准/保守回本周期")
            smooth_click(page, page.get_by_role("button", name="财务沙盘"), pause_after_ms=1800)
            fin_sliders = page.locator("aside input[type='range']")
            if fin_sliders.count() >= 3:
                set_range_smooth(page, fin_sliders.nth(0), "45", pause_after_ms=1500)
                set_range_smooth(page, fin_sliders.nth(2), "85", pause_after_ms=2000)

            set_caption(page, "03 · 多点位横向PK台", "关键空间、竞品、租金与 ROI 指标同屏对决，快速锁定最优铺位")
            smooth_click(page, page.get_by_role("button", name="点位PK"), pause_after_ms=3200)

            # 4. City & Business Format Switching
            set_caption(page, "04 · 多城市与多业态引擎", "一键切换北上杭深 4 大城市与 4 大高频实体商业业态")
            smooth_click(page, page.get_by_role("button", name="杭州"), pause_after_ms=1800)
            smooth_click(page, page.get_by_role("button", name="精品健身"), pause_after_ms=2200)
            smooth_click(page, page.get_by_role("button", name="雷达权重"), pause_after_ms=1600)
            smooth_click(page, page.get_by_role("button", name="深圳"), pause_after_ms=1800)
            smooth_click(page, page.get_by_role("button", name="超充驿站"), pause_after_ms=2200)
            smooth_click(page, page.get_by_role("button", name="上海"), pause_after_ms=1400)
            smooth_click(page, page.get_by_role("button", name="精品咖啡"), pause_after_ms=1600)

            # 5. Spatial AI Copilot + MCP Tool Call Trace
            set_caption(page, "05 · 空间AI副驾驶 + MCP追踪", "自然语言空间推理，完整暴露底层高德 MCP 工具链参数与耗时")
            smooth_click(page, page.get_by_role("button", name="空间 AI 副驾驶"), pause_after_ms=1800)
            smooth_click(
                page,
                page.get_by_role("button", name="对比竞品分流风险，哪个点位最蓝海？"),
                pause_after_ms=3200,
            )
            smooth_click(
                page,
                page.get_by_role("button", name="测算各点位租金与静态回本周期"),
                pause_after_ms=3200,
            )
            smooth_click(page, page.get_by_role("button", name="关闭副驾驶"), pause_after_ms=1000)

            # 6. API Key & MCP Server Dual-Mode Modal
            set_caption(page, "06 · 双模接入与MCP配置", "零硬编码密钥：支持零 Key 即开即用或填入高德 Web Key 秒切实时 API")
            smooth_click(page, page.get_by_role("button", name="零Key演示模式"), pause_after_ms=3400)
            smooth_click(page, page.get_by_role("button", name="取消"), pause_after_ms=1000)

            # 7. Standalone HTML Report Export + Closing Banner
            set_caption(page, "07 · 一键导出离线HTML报告", "输出可交互商业选址报告 + 高德地图一键实地导航，实现决策闭环")
            with page.expect_download() as dl_info:
                smooth_click(page, page.get_by_role("button", name="导出 HTML 报告"), pause_after_ms=800)
            dl = dl_info.value
            dl.save_as(str(tmp_dir / dl.suggested_filename))
            page.wait_for_timeout(2400)

            # Hover Amap URI button to highlight field-visit handoff
            amap_btn = page.locator("a[href*='uri.amap.com']").last
            if amap_btn.is_visible():
                box = amap_btn.bounding_box()
                if box:
                    move_cursor_to(page, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, wait_ms=1200)

            set_caption(page, "舆策 · SitePulse AI", "2026 第二届高德空间智能开发者大赛（探图者计划）· 在线体验已就绪")
            page.wait_for_timeout(3200)

            video_path = Path(page.video.path())
            context.close()
            browser.close()

        print(f"Raw WebM recorded: {video_path} ({video_path.stat().st_size} bytes)")
        print(f"Live runtime errors during recording: console={len(console_errors)}, page={len(page_errors)}")
        if console_errors or page_errors:
            print("ERRORS:", console_errors, page_errors)
            return 1

        # Transcode to crisp 1080P H.264 MP4 with faststart
        ffmpeg_cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(video_path),
            "-vf",
            "scale=1920:1080:flags=lanczos",
            "-r",
            "30",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "19",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-an",
            str(OUT_MP4),
        ]
        subprocess.run(ffmpeg_cmd, check=True)
        print(f"Final 1080P MP4 saved: {OUT_MP4} ({OUT_MP4.stat().st_size} bytes)")
        return 0
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
