#!/usr/bin/env python3
"""
Automated Playwright verification for 舆策 SitePulse AI:
- Launches `vite preview` against production `dist/`
- Verifies 0 console errors, 0 uncaught page errors, 0 failed network requests
- Tests all core interactive user journeys:
  1. Initial desktop render (Shanghai · Specialty Coffee)
  2. City switch (Hangzhou) & Vertical switch (Boutique Fitness)
  3. Inspector tabs (Radar -> Tide/Huff -> Finance Simulator -> Compare PK)
  4. Spatial AI Copilot drawer + multi-turn MCP tool-call trace
  5. API Key & MCP Config modal open/close
  6. Standalone HTML Report download trigger
- Captures high-resolution verification screenshots for visual inspection.
"""

import os
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "verification-screenshots"
SHOT_DIR.mkdir(parents=True, exist_ok=True)
PORT = 4179
URL = f"http://127.0.0.1:{PORT}/"


def main() -> int:
    server = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []

    try:
        # Wait for server readiness
        time.sleep(1.8)

        with sync_playwright() as p:
            browser = p.chromium.launch()
            context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
            page = context.new_page()

            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("requestfailed", lambda req: failed_requests.append(f"{req.url}: {req.failure}"))

            page.goto(URL, wait_until="networkidle", timeout=15000)
            page.wait_for_timeout(600)

            # Assert main brand & GIS map rendered
            assert page.locator("text=SitePulse AI").is_visible(), "Brand title missing"
            assert page.locator("text=候选点位智能排行").is_visible(), "Ranking panel missing"
            assert page.locator("svg").count() >= 2, "Expected GIS map + radar SVGs"

            # Screenshot 1: Main Spatial Workbench (Shanghai)
            page.screenshot(path=str(SHOT_DIR / "01-main-workbench.png"), full_page=False)

            # Switch Inspector tabs
            page.get_by_role("button", name="潮汐竞品").click()
            page.wait_for_timeout(300)
            assert page.locator("text=24 小时客流潮汐曲线").is_visible(), "Tide chart missing"
            page.screenshot(path=str(SHOT_DIR / "02-tide-huff.png"), full_page=False)

            page.get_by_role("button", name="财务沙盘").click()
            page.wait_for_timeout(300)
            assert page.locator("text=静态回本周期压力测试").is_visible(), "Finance stress test missing"

            page.get_by_role("button", name="点位PK").click()
            page.wait_for_timeout(300)
            assert page.locator("text=Huff份额").is_visible(), "Compare table missing"

            # Switch city to 杭州 and vertical to 精品健身
            page.get_by_role("button", name="杭州").click()
            page.wait_for_timeout(250)
            page.get_by_role("button", name="精品健身").click()
            page.wait_for_timeout(300)
            assert page.locator("text=HZ-A").first.is_visible(), "Hangzhou sites failed to load"

            # Open Spatial AI Copilot & send quick prompt
            page.get_by_role("button", name="空间 AI 副驾驶").click()
            page.wait_for_timeout(300)
            assert page.locator("text=空间智能 AI 副驾驶").is_visible(), "Copilot drawer did not open"
            page.get_by_role("button", name="对比竞品分流风险，哪个点位最蓝海？").click()
            page.wait_for_timeout(500)
            assert page.locator("text=蓝海最优").is_visible(), "Copilot response missing"
            page.screenshot(path=str(SHOT_DIR / "03-copilot-mcp-trace.png"), full_page=False)
            page.get_by_role("button", name="关闭副驾驶").click()
            page.wait_for_timeout(200)

            # Open API Key & MCP Config modal
            page.get_by_role("button", name="零Key演示模式").click()
            page.wait_for_timeout(250)
            assert page.locator("text=高德开放平台 API Key 与 MCP 配置").is_visible(), "API Key modal missing"
            page.screenshot(path=str(SHOT_DIR / "04-amap-key-mcp-modal.png"), full_page=False)
            page.get_by_role("button", name="取消").click()
            page.wait_for_timeout(200)

            # Verify Export Standalone HTML Report download works
            with page.expect_download() as dl_info:
                page.get_by_role("button", name="导出 HTML 报告").click()
            download = dl_info.value
            dl_path = SHOT_DIR / download.suggested_filename
            download.save_as(str(dl_path))
            assert dl_path.exists() and dl_path.stat().st_size > 2500, "Exported HTML report is empty"

            # Verify no horizontal overflow at 1440x900
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, "Unexpected horizontal overflow detected"

            browser.close()

        print("=== PLAYWRIGHT VERIFICATION SUMMARY ===")
        print(f"Console errors : {len(console_errors)}")
        print(f"Page errors    : {len(page_errors)}")
        print(f"Failed requests: {len(failed_requests)}")
        print(f"Exported report: {dl_path} ({dl_path.stat().st_size} bytes)")
        print(f"Screenshots    : {SHOT_DIR}")

        if console_errors or page_errors or failed_requests:
            print("ERRORS:", console_errors, page_errors, failed_requests)
            return 1
        print("STATUS: ALL CHECKS PASSED (0 ERRORS)")
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    sys.exit(main())
