import { useState, useEffect } from 'react';
import { Sparkles, TrendingUp, ShoppingCart, ShieldCheck, Loader2, KeyRound } from 'lucide-react';
import { getAllBills, getAllPurchases, getAllProducts, getAllExpenses, getProfile } from '../store';
import { runGstAudit } from '../utils/gstAudit';
import { toast } from './Toast';

const AI_SETTINGS_KEY = 'gst_ai_settings_v1';

function loadAiSettings() {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        baseUrl: p.baseUrl || 'http://localhost:1234',
        model: p.model || '',
        apiKey: p.apiKey || '',
      };
    }
  } catch {
    // ignore
  }
  return { baseUrl: 'http://localhost:1234', model: '', apiKey: '' };
}

export default function AiInsights() {
  const [settings, setSettings] = useState(loadAiSettings);
  const [loading, setLoading] = useState(false);
  const [activePrompt, setActivePrompt] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const buildSummary = async () => {
    const [bills, purchases, products, expenses, profile] = await Promise.all([
      getAllBills().catch(() => []),
      getAllPurchases().catch(() => []),
      getAllProducts().catch(() => []),
      getAllExpenses().catch(() => []),
      getProfile().catch(() => ({})),
    ]);

    const activeBills = (bills || []).filter((b) => !b.cancelled);
    const itemSales = {};
    let totalSales = 0;
    for (const b of activeBills) {
      totalSales += Number(b.totals?.grandTotal ?? b.grandTotal ?? 0);
      for (const it of b.items || []) {
        const name = it.name || it.description || 'Unnamed';
        if (!itemSales[name]) itemSales[name] = { qty: 0, revenue: 0 };
        itemSales[name].qty += Number(it.qty ?? it.quantity ?? 1);
        itemSales[name].revenue += Number(it.total ?? it.amount ?? 0);
      }
    }
    const topSelling = Object.entries(itemSales)
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 15)
      .map(([name, s]) => ({ name, qty: s.qty, revenue: Math.round(s.revenue) }));

    const lowStock = (products || [])
      .filter((p) => {
        const stock = Number(p.stock ?? p.openingStock ?? 0);
        const reorder = Number(p.reorderLevel ?? 10);
        return p.trackStock !== false && stock <= reorder;
      })
      .slice(0, 20)
      .map((p) => ({ name: p.name, stock: Number(p.stock ?? 0), reorderLevel: Number(p.reorderLevel ?? 10), godown: p.godown || '' }));

    const totalPurchases = (purchases || []).reduce((s, p) => s + Number(p.totals?.grandTotal ?? p.grandTotal ?? p.amount ?? 0), 0);
    const totalExpenses = (expenses || []).reduce((s, e) => s + Number(e.amount ?? 0), 0);
    const auditIssues = runGstAudit(activeBills, profile).slice(0, 20).map((a) => a.msg);

    return {
      totalInvoices: activeBills.length,
      totalSales: Math.round(totalSales),
      totalPurchases: Math.round(totalPurchases),
      totalExpenses: Math.round(totalExpenses),
      topSelling,
      lowStock,
      auditIssuesCount: auditIssues.length,
      auditIssues,
    };
  };

  const runInsight = async (mode, label) => {
    setLoading(true);
    setActivePrompt(label);
    setResult('');
    try {
      const summary = await buildSummary();
      const prompts = {
        all: 'Give a concise, actionable business report covering: 1) What is selling most, 2) What to purchase/restock, and 3) Key GST & audit issues to fix.',
        selling: 'Analyze topSelling and totalSales. Explain what is selling most, revenue drivers, and where to focus.',
        purchase: 'Analyze lowStock and totalPurchases. Recommend exactly what items to purchase/restock and in what priority.',
        audit: 'Analyze auditIssues and expenses. List the GST/audit risks and what should be fixed before filing.',
      };
      const payload = {
        messages: [
          { role: 'system', content: 'You are a practical Indian GST & business advisor. Be concise, clear, and use bullet points.' },
          { role: 'user', content: `${prompts[mode]}\n\nBusiness Data Summary:\n${JSON.stringify(summary, null, 2)}` },
        ],
        temperature: 0.3,
        ...(settings.model?.trim() ? { model: settings.model.trim() } : {}),
      };

      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: settings.baseUrl,
          apiKey: settings.apiKey,
          model: settings.model,
          messages: payload.messages,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'AI request failed');
        setResult(data.content || 'No response from model.');
      } else {
        // Direct fallback to LM Studio / OpenAI-compatible endpoint
        const cleanBase = String(settings.baseUrl || 'http://localhost:1234').replace(/\/+$/, '');
        const endpoint = cleanBase.endsWith('/v1') ? `${cleanBase}/chat/completions` : `${cleanBase}/v1/chat/completions`;
        const headers = { 'Content-Type': 'application/json' };
        if (settings.apiKey?.trim()) headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
        const directRes = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload) });
        const directData = await directRes.json();
        if (!directRes.ok) throw new Error(directData?.error?.message || `AI error ${directRes.status}`);
        setResult(directData?.choices?.[0]?.message?.content || 'No response from model.');
      }
    } catch (err) {
      toast(err.message || 'Could not connect to LM Studio / AI.', 'error');
      setResult(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2 className="page-title" style={{ margin: 0 }}>
          <Sparkles size={20} style={{ verticalAlign: '-3px', marginRight: '0.4rem' }} />
          AI Business Insights (LM Studio / API)
        </h2>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3 className="section-title">Connection Settings</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
          <div>
            <label className="form-label">Server URL (LM Studio / OpenAI-compatible)</label>
            <input className="form-input" value={settings.baseUrl}
              onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
              placeholder="http://localhost:1234" />
          </div>
          <div>
            <label className="form-label">Model Name (optional for LM Studio)</label>
            <input className="form-input" value={settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value })}
              placeholder="e.g. qwen2.5-7b-instruct" />
          </div>
          <div>
            <label className="form-label"><KeyRound size={12} style={{ verticalAlign: '-1px' }} /> API Key (optional)</label>
            <input type="password" className="form-input" value={settings.apiKey}
              onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
              placeholder="Leave blank for local LM Studio" />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <h3 className="section-title">One-Click Insights</h3>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" disabled={loading} onClick={() => runInsight('all', 'Full Business Insights')}>
            <Sparkles size={15} /> Full Business Insights
          </button>
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => runInsight('selling', "What's Selling More")}>
            <TrendingUp size={15} /> What&apos;s Selling More
          </button>
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => runInsight('purchase', 'What to Purchase / Restock')}>
            <ShoppingCart size={15} /> What to Purchase
          </button>
          <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => runInsight('audit', 'GST & Audit Check')}>
            <ShieldCheck size={15} /> GST &amp; Audit Check
          </button>
        </div>

        {loading && (
          <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Loader2 size={16} className="spin" /> Analyzing your business data ({activePrompt})...
          </div>
        )}

        {!loading && result && (
          <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: 8, background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border)', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
            {result}
          </div>
        )}
      </div>
    </div>
  );
}
