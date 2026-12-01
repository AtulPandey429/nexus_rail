'use client';

import React, { useEffect, useState } from 'react';
import { Droplets, ExternalLink, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

type FaucetChain = 'stellar' | 'xrpl';

export default function TestnetFaucetPage() {
  const [chain, setChain] = useState<FaucetChain>('stellar');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    amount: string;
    address: string;
    txHash?: string | null;
    explorerUrl: string;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('nexus_user');
      if (!raw) return;
      const u = JSON.parse(raw);
      if (chain === 'stellar' && u?.stellarAddress) setAddress(u.stellarAddress);
      else if (chain === 'xrpl' && u?.xrplAddress) setAddress(u.xrplAddress);
    } catch {
      // ignore
    }
  }, [chain]);

  const handleFund = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/faucet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chain, address: address.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to fund testnet address');
      }
      setResult({
        amount: data.amount,
        address: data.address,
        txHash: data.txHash,
        explorerUrl: data.explorerUrl,
      });
    } catch (err: any) {
      setError(err?.message || 'Faucet request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 mb-3">
              <Droplets className="w-3.5 h-3.5" />
              <span>TESTNET ONLY</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
              Testnet Faucet (XLM & XRP)
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1">
              Apna Stellar ya XRPL testnet address daalein aur testing ke liye free XLM / XRP receive karein.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setChain('stellar');
              setResult(null);
              setError('');
            }}
            className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
              chain === 'stellar'
                ? 'border-[var(--gold)] bg-[var(--gold)]/15 text-[var(--foreground)]'
                : 'border-[var(--border)] bg-[var(--card-subtle)] text-[var(--muted)] hover:text-[var(--foreground)]'
            }`}
          >
            Stellar Testnet (XLM)
          </button>
          <button
            type="button"
            onClick={() => {
              setChain('xrpl');
              setResult(null);
              setError('');
            }}
            className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
              chain === 'xrpl'
                ? 'border-[var(--gold)] bg-[var(--gold)]/15 text-[var(--foreground)]'
                : 'border-[var(--border)] bg-[var(--card-subtle)] text-[var(--muted)] hover:text-[var(--foreground)]'
            }`}
          >
            XRPL Testnet (XRP)
          </button>
        </div>

        <form onSubmit={handleFund} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--muted)] mb-1.5">
              {chain === 'stellar' ? 'Stellar Public Address (G...)' : 'XRPL Classic Address (r...)'}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={chain === 'stellar' ? 'G...' : 'r...'}
              required
              className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--card-subtle)] text-sm font-mono text-[var(--foreground)] focus:outline-none focus:border-[var(--gold)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !address.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--gold)] hover:bg-[var(--gold-bright)] text-[#08090C] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Droplets className="w-4 h-4" />}
            <span>{loading ? 'Funding address...' : `Get Testnet ${chain === 'stellar' ? 'XLM' : 'XRP'}`}</span>
          </button>
        </form>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2 text-xs text-emerald-300">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>Funded {result.amount}</span>
            </div>
            <div className="font-mono break-all text-[var(--foreground)]">Address: {result.address}</div>
            {result.txHash && <div className="font-mono break-all">Tx: {result.txHash}</div>}
            <a
              href={result.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--gold)] hover:underline font-medium pt-1"
            >
              <span>View on Testnet Explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
