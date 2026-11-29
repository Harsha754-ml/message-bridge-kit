import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_KEY_SCOPES, type ApiKeyScope } from '@messagebridge/contracts';
import { DEFAULT_TENANT_ID } from '../database/db';
import type { GatewayRepository } from '../database/repositories';
import { hashApiKey, verifyScopedToken } from './crypto';

export interface AuthContext {
  tenantId: string;
  actor: string;
  scopes: ApiKeyScope[];
  authType: 'api_key' | 'scoped_token' | 'bootstrap_admin';
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

export function createAuthHook(deps: {
  repo: GatewayRepository;
  scopedTokenSecret: string;
  bootstrapAdminKey: string;
}) {
  return async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const authHeader = req.headers.authorization;
    const xApiKey = req.headers['x-api-key'];
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : typeof xApiKey === 'string'
          ? xApiKey.trim()
          : '';

    if (!token) {
      return reply.code(401).send({
        error: { code: 'UNAUTHORIZED', message: 'Missing API key or scoped token' },
      });
    }

    if (token === deps.bootstrapAdminKey) {
      req.auth = {
        tenantId:
          typeof req.headers['x-tenant-id'] === 'string' && req.headers['x-tenant-id'].trim()
            ? req.headers['x-tenant-id'].trim()
            : DEFAULT_TENANT_ID,
        actor: 'bootstrap_admin',
        scopes: [...API_KEY_SCOPES],
        authType: 'bootstrap_admin',
      };
      deps.repo.ensureTenant(req.auth.tenantId);
      return;
    }

    if (token.startsWith('mbk_tok_')) {
      const parsed = verifyScopedToken(token, deps.scopedTokenSecret);
      if (!parsed) {
        return reply.code(401).send({
          error: { code: 'UNAUTHORIZED', message: 'Invalid or expired scoped token' },
        });
      }
      req.auth = {
        tenantId: parsed.tenantId,
        actor: parsed.sub,
        scopes: parsed.scopes,
        authType: 'scoped_token',
      };
      return;
    }

    const keyHash = hashApiKey(token);
    const apiKey = deps.repo.findActiveApiKeyByHash(keyHash);
    if (!apiKey) {
      return reply.code(401).send({
        error: { code: 'UNAUTHORIZED', message: 'Invalid or revoked API key' },
      });
    }

    req.auth = {
      tenantId: apiKey.tenantId,
      actor: `key:${apiKey.prefix}`,
      scopes: apiKey.scopes,
      authType: 'api_key',
    };
  };
}

export function requireScope(scope: ApiKeyScope) {
  return async function checkScope(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const auth = req.auth;
    if (!auth) {
      return reply.code(401).send({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }
    if (!auth.scopes.includes('admin') && !auth.scopes.includes(scope)) {
      return reply.code(403).send({
        error: {
          code: 'FORBIDDEN',
          message: `Missing required scope: ${scope}`,
        },
      });
    }
  };
}
