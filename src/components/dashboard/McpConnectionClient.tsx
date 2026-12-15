"use client";

import * as React from "react";
import { Check, Copy, ExternalLink, Sparkles } from "lucide-react";

export function McpConnectionClient({ quizId, mcpUrl }: { quizId: string; mcpUrl: string }) {
  const [copied, setCopied] = React.useState(false);
  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => setOrigin(window.location.origin), []);
  const connectionUrl = origin ? `${origin}/api/mcp/${quizId}` : mcpUrl;
  const prompt = `Use o Quiz Construtor para montar um rascunho. As perguntas e imagens estão anexadas nesta conversa. Analise o conteúdo, escolha um design visual coerente, organize textos e imagens e aplique tudo ao quiz atual. Não publique; deixe como rascunho para eu revisar.`;

  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-800"><Sparkles className="h-5 w-5" /></div>
        <h2 className="mt-4 text-lg font-semibold text-slate-950">1. Adicione a conexão MCP</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">Na sua IA, adicione um servidor MCP remoto e cole este endereço. A conexão pedirá que você entre no Quiz Construtor e autorize o acesso ao rascunho.</p>
        <label htmlFor="mcp-server-url" className="mt-5 block text-xs font-semibold text-slate-700">Endereço do servidor</label>
        <div className="mt-1.5 flex gap-2">
          <input id="mcp-server-url" readOnly value={connectionUrl} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700" />
          <button type="button" onClick={() => void copy(connectionUrl)} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400" aria-label="Copiar endereço MCP">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}{copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <ol className="mt-5 space-y-2.5 text-xs leading-5 text-slate-600">
          <li className="flex gap-2"><span className="font-semibold text-violet-700">2.</span><span>Entre na sua IA e abra as integrações ou conexões MCP.</span></li>
          <li className="flex gap-2"><span className="font-semibold text-violet-700">3.</span><span>Adicione o endereço acima como um servidor remoto e conclua a autorização do Quiz Construtor.</span></li>
          <li className="flex gap-2"><span className="font-semibold text-violet-700">4.</span><span>Envie as perguntas e imagens à IA e peça para ela montar o quiz usando o servidor conectado.</span></li>
        </ol>
        <a href="https://modelcontextprotocol.io/docs" target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-violet-800 hover:text-violet-950">Sobre conexões MCP <ExternalLink className="h-3.5 w-3.5" /></a>
      </section>

      <section className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-950">Peça o design do quiz</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">Você fornece as perguntas e imagens. A IA analisa o material, escolhe um visual, organiza a ordem e salva o resultado neste rascunho.</p>
        <label htmlFor="ai-prompt-example" className="mt-5 block text-xs font-semibold text-slate-700">Exemplo de pedido para sua IA</label>
        <textarea id="ai-prompt-example" readOnly value={prompt} rows={5} className="mt-1.5 w-full resize-none rounded-xl border border-violet-200 bg-white p-3 text-xs leading-5 text-slate-700" />
        <button type="button" onClick={() => void copy(prompt)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-violet-900 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copiar exemplo
        </button>
        <p className="mt-4 rounded-xl border border-violet-200/80 bg-white/70 p-3 text-xs leading-5 text-slate-600">A IA só salva um rascunho. Você poderá revisar o design e fazer ajustes no editor antes de publicar.</p>
      </section>
    </div>
  );
}
