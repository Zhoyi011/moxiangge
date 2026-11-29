/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IncomingMessage, ServerResponse } from 'http';
import { handleCors } from '../_lib/cors';
import { handleAiAnnouncement } from '../_lib/aiService';

interface ServerlessReq extends IncomingMessage {
  body?: unknown;
}

interface ServerlessRes extends ServerResponse {
  status?: (code: number) => ServerlessRes;
  json?: (payload: unknown) => void;
}

async function readRequestBody(req: ServerlessReq): Promise<unknown> {
  if (req.body !== undefined) return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  if (handleCors(req, res)) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  let body: unknown;
  try {
    body = await readRequestBody(req);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: '请求体 JSON 格式有误' }));
    return;
  }

  const result = await handleAiAnnouncement(body);
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(result.body));
}
