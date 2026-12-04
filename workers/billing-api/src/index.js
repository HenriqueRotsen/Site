import { json, noContent } from './lib/http.js';
import { cleanupExpiredSessions, renewSessionIfNeeded } from './lib/session.js';
import { handleAdminAuth } from './routes/auth-admin.js';
import { handleClientAuth } from './routes/auth-client.js';
import { handleAdminClients } from './routes/admin-clients.js';
import { handleAdminIssuer } from './routes/admin-issuer.js';
import { handleAdminInvoices } from './routes/admin-invoices.js';
import { handleAdminDashboard } from './routes/admin-dashboard.js';
import { handleAdminCnpjLookup } from './routes/admin-cnpj-lookup.js';
import { handleAdminNfse } from './routes/admin-nfse.js';
import { handleAdminContracts } from './routes/admin-contracts.js';
import { handleAdminContractTemplates } from './routes/admin-contract-templates.js';
import { handleClientPortal } from './routes/client-portal.js';
import { handleAdminServices } from './routes/admin-services.js';
import { handleAdminProposals } from './routes/admin-proposals.js';
import { handlePublicProposals } from './routes/public-proposals.js';
import { handlePublicSign } from './routes/public-sign.js';
import { handleAdminTimeline } from './routes/admin-timeline.js';
import { handleCron } from './cron.js';

async function route(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin') || '';
  const path = url.pathname.replace(/\/$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return noContent(204, origin);
  }

  if (path === '/health' && request.method === 'GET') {
    return json({ ok: true, service: 'billing-api-henrique' }, 200, origin);
  }

  const handlers = [
    handlePublicSign,
    handlePublicProposals,
    handleAdminProposals,
    handleAdminTimeline,
    handleAdminAuth,
    handleClientAuth,
    handleClientPortal,
    handleAdminClients,
    handleAdminIssuer,
    handleAdminInvoices,
    handleAdminNfse,
    handleAdminContractTemplates,
    handleAdminContracts,
    handleAdminServices,
    handleAdminDashboard,
    handleAdminCnpjLookup,
  ];

  for (const handler of handlers) {
    const response = await handler(request, env, origin, path);
    if (response) return response;
  }

  return json({ error: 'Not found' }, 404, origin);
}

export default {
  async fetch(request, env, ctx) {
    try {
      ctx.waitUntil(cleanupExpiredSessions(env.DB));
      const renewedCookie =
        request.method === 'OPTIONS' ? null : await renewSessionIfNeeded(env.DB, request, env);
      const response = await route(request, env);
      // Sessão deslizante: reenvia o cookie com a nova validade, exceto quando a rota já
      // mexeu no cookie (login/logout).
      if (renewedCookie && !response.headers.has('Set-Cookie')) {
        const renewed = new Response(response.body, response);
        renewed.headers.append('Set-Cookie', renewedCookie);
        return renewed;
      }
      return response;
    } catch (err) {
      console.error('billing-api error:', err);
      const origin = request.headers.get('Origin') || '';
      const message = err?.message ? String(err.message).slice(0, 500) : 'Internal server error';
      return json({ error: message }, 500, origin);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(handleCron(env));
  },
};
