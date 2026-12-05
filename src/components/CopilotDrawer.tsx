import React, { useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Terminal,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import type { CopilotMessage, McpToolTrace } from '../types/spatial';

interface CopilotDrawerProps {
  open: boolean;
  messages: CopilotMessage[];
  recentTraces: McpToolTrace[];
  busy: boolean;
  onClose: () => void;
  onSend: (query: string) => void;
  onExecuteAction: (action: NonNullable<CopilotMessage['suggestedAction']>) => void;
}

const QUICK_PROMPTS = [
  '对比竞品分流风险，哪个点位最蓝海？',
  '测算各点位租金与静态回本周期',
  '分析当前点位 15 分钟通勤等时圈与潮汐',
  '汇总首推方案并生成可交互 HTML 报告',
];

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  open,
  messages,
  recentTraces,
  busy,
  onClose,
  onSend,
  onExecuteAction,
}) => {
  const [input, setInput] = useState('');
  const [showTraceLog, setShowTraceLog] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const handleSubmit: React.FormEventHandler = (e) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    onSend(input.trim());
    setInput('');
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[430px] flex-col border-l border-cyan-500/30 bg-[#081020]/98 shadow-2xl shadow-black/60 backdrop-blur-xl">
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">空间智能 AI 副驾驶</h2>
            <p className="text-[10px] text-slate-400">
              可追溯高德 MCP 工具链调用 · 自然语言空间推理
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="关闭副驾驶"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live MCP Trace Strip */}
      <div className="border-b border-slate-800/80 bg-slate-950/70 px-4 py-2">
        <button
          type="button"
          onClick={() => setShowTraceLog((s) => !s)}
          className="flex w-full items-center justify-between text-[11px] font-semibold text-cyan-300"
        >
          <span className="flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5" />
            高德 MCP / API 实时调用追踪 ({recentTraces.length})
          </span>
          {showTraceLog ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {showTraceLog && (
          <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto pr-1">
            {recentTraces.slice(0, 5).map((tr) => (
              <div
                key={tr.id}
                className="rounded-md border border-slate-800/90 bg-slate-900/90 px-2 py-1.5 font-mono text-[10px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-300">{tr.toolName}</span>
                  <span className="text-slate-500">
                    {tr.mode === 'live' ? 'LIVE' : 'DEMO'} · {tr.latencyMs}ms
                  </span>
                </div>
                <div className="mt-0.5 truncate text-slate-300">{tr.summary}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'rounded-tr-sm bg-cyan-600/90 text-white'
                  : 'rounded-tl-sm border border-slate-800 bg-slate-900/90 text-slate-200'
              }`}
            >
              {msg.content}

              {msg.traces && msg.traces.length > 0 && (
                <div className="mt-2.5 space-y-1 border-t border-slate-800 pt-2">
                  {msg.traces.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-300/90"
                    >
                      <Cpu className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {tr.toolName} → {tr.summary}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {msg.suggestedAction && (
                <button
                  type="button"
                  onClick={() => onExecuteAction(msg.suggestedAction!)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25"
                >
                  <span>{msg.suggestedAction.label}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
            <span className="mt-1 px-1 text-[10px] text-slate-500">{msg.timestamp}</span>
          </div>
        ))}

        {busy && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-cyan-300">
            <span className="h-2 w-2 animate-ping rounded-full bg-cyan-400" />
            正在调用高德空间工具链计算…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Starter Prompts */}
      <div className="border-t border-slate-800/80 bg-slate-950/50 px-3 py-2">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={busy}
              onClick={() => onSend(prompt)}
              className="rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-[10.5px] text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Input Box */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-slate-800 p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入选址问题或任意地址（如：徐汇滨江竞品分析）…"
          className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500 text-white transition-colors hover:bg-cyan-400 disabled:opacity-40"
          aria-label="发送问题"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
