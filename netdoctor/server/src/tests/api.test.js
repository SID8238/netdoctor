import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const app = require('../app');

describe('REST API Endpoints & Validation', () => {
  it('GET /api/health returns 200 and operational status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
  });

  it('handles 404 for unknown routes cleanly with JSON error', async () => {
    const res = await request(app).get('/api/non-existent-route');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.message).toContain('Not Found - /api/non-existent-route');
  });

  it('rejects invalid network creation with validation errors', async () => {
    const res = await request(app)
      .post('/api/networks')
      .send({
        // Missing name
        description: 'Network without required name',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBeDefined();
  });

  it('rejects invalid failure injection parameters', async () => {
    const res = await request(app)
      .post('/api/networks/demo-id/failures')
      .send({
        type: 'invalid_failure_type', // Must match enum
        targetId: 'node-1',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid packet simulation payload', async () => {
    const res = await request(app)
      .post('/api/networks/demo-id/packets')
      .send({
        sourceId: 'src-1',
        // Missing destinationId
        protocol: 'INVALID_PROTO',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
