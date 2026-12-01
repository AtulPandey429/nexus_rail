import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const chain = String(body?.chain || '').toLowerCase();
    const address = String(body?.address || '').trim();

    if (chain === 'stellar') {
      if (!/^G[A-Z2-7]{55}$/.test(address)) {
        return NextResponse.json(
          { success: false, error: 'Invalid Stellar address. Must start with "G" and be 56 characters.' },
          { status: 400 }
        );
      }

      const res = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`, {
        method: 'GET',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            error: data?.detail || data?.title || 'Stellar Friendbot request failed (account may already be funded).',
          },
          { status: res.status }
        );
      }

      return NextResponse.json({
        success: true,
        chain: 'stellar',
        address,
        amount: '10,000 XLM (Testnet)',
        txHash: data?.hash || null,
        explorerUrl: `https://stellar.expert/explorer/testnet/account/${address}`,
      });
    }

    if (chain === 'xrpl') {
      if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(address)) {
        return NextResponse.json(
          { success: false, error: 'Invalid XRPL address. Must start with "r" and be 25-35 characters.' },
          { status: 400 }
        );
      }

      const res = await fetch('https://faucet.altnet.rippletest.net/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: address }),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: data?.error || 'XRPL Testnet faucet request failed.' },
          { status: res.status }
        );
      }

      return NextResponse.json({
        success: true,
        chain: 'xrpl',
        address,
        amount: `${data?.amount ?? 100} XRP (Testnet)`,
        txHash: data?.hash || null,
        explorerUrl: `https://testnet.xrpl.org/accounts/${address}`,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported chain. Choose stellar or xrpl.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Faucet request failed' }, { status: 500 });
  }
}
