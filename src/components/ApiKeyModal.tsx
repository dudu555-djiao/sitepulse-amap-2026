import React, { useState } from 'react';
import { KeyRound, X, CheckCircle2, AlertCircle, Copy, Check, ExternalLink } from 'lucide-react';
import { testAmapKeyConnection } from '../services/amapClient';

interface ApiKeyModalProps {
  open: boolean;
  currentKey: string;
  adcode: string;
  onClose: () => void;
  onSaveKey: (key: string) => void;
}

const MCP_SNIPPET = `{
  "mcpServers": {
    "amap-maps-streamableHTTP": {
      "url": "https://mcp.amap.com/mcp?key=YOUR_AMAP_WEB_KEY"
    },
    "amap-maps-local": {
      "command": "npx",
      "args": ["-y", "@amap/amap-maps-mcp-server"],
      "env": {
        "AMAP_MAPS_API_KEY": "YOUR_AMAP_WEB_KEY"
      }
    }
  }
}`;

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  open,
  currentKey,
  adcode,
  onClose,
  onSaveKey,
}) => {
  const [draftKey, setDraftKey] = useState(currentKey);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleTest = async () => {
    if (!draftKey.trim()) {
      setTestResult({ ok: false, message: '请先填入高德开放平台 Web 服务 Key，或留空使用零 Key 演示模式。' });
      return;
    }
    setTesting(true);
    const res = await testAmapKeyConnection(draftKey.trim(), adcode);
    setTestResult({ ok: res.ok, message: `${res.message}（${res.latencyMs}ms）` });
    setTesting(false);
  };

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText(MCP_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0b1324] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">高德开放平台 API Key 与 MCP 配置</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="关闭弹窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-3 text-slate-300">
            <p className="leading-relaxed">
              本应用采用<strong>双模无缝架构</strong>且<strong>零硬编码密钥</strong>：
              留空时自动运行高精多城市演示数据集；填入您自己的高德 Web 服务 Key（仅保存在本地浏览器，不上传第三方）后，立即切换为实时高德 POI 检索、步行路径规划、地理编码与实时气象 API。
            </p>
            <a
              href="https://console.amap.com/dev/key/app"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 font-medium text-cyan-300 hover:underline"
            >
              前往高德开放平台申请免费 Web 服务 Key
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div>
            <label htmlFor="amap-key-input" className="mb-1.5 block font-semibold text-slate-200">
              高德 Web 服务 Key（可选）
            </label>
            <div className="flex gap-2">
              <input
                id="amap-key-input"
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="留空则使用零 Key 演示模式…"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={testing}
                onClick={handleTest}
                className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
              >
                {testing ? '测试中…' : '测试连通'}
              </button>
            </div>
            {testResult && (
              <div
                className={`mt-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] ${
                  testResult.ok
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-rose-500/15 text-rose-300'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-slate-200">
                配套高德 MCP Server 配置（Cursor / Trae / Claude）
              </span>
              <button
                type="button"
                onClick={handleCopyMcp}
                className="flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? '已复制' : '复制 JSON'}</span>
              </button>
            </div>
            <pre className="max-h-40 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[10.5px] leading-relaxed text-slate-300">
              {MCP_SNIPPET}
            </pre>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => {
              setDraftKey('');
              onSaveKey('');
              onClose();
            }}
            className="text-xs text-slate-400 hover:text-slate-200"
          >
            清除 Key（切回演示模式）
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveKey(draftKey.trim());
                onClose();
              }}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-cyan-400"
            >
              保存并应用
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
