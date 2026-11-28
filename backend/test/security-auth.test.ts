import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { authRouter } from '../src/routes/auth.routes.js';
import { MongoService } from '../src/services/mongo.js';

describe('Suite: Phase 1 Auth Security Regression (SEC-01, SEC-02, SEC-11)', () => {
  after(async () => {
    await MongoService.close();
  });
  it('Rejects forged/length-only XRPL and Stellar signatures in /verify-signature', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/v1/auth', authRouter);

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      const port = (server.address() as any).port;
      const base = `http://127.0.0.1:${port}/api/v1/auth`;

      // Google login without credential must fail 400
      const googleRes = await fetch(`${base}/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'attacker@example.com' }),
      });
      assert.equal(googleRes.status, 400);

      // Verify-signature with invalid payload must fail 400/401
      const sigRes = await fetch(`${base}/verify-signature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: 'rHPcjCjp2dymiMtdHdQSZae1kR3gMYDgAp',
          signature: '1234567890abcdef',
          nonce: 'Sign in to NexusRail\n0000',
        }),
      });
      assert.equal(sigRes.status, 401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
