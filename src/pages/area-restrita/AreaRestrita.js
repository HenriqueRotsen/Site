import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { billingApi } from '../../api/billing';
import { PortalLoading } from './PortalAuth';

/**
 * Entrada do Portal (botão "Portal" do menu).
 * Com sessão ativa, vai direto para o app (admin ou cliente); sem sessão, abre o login do cliente.
 */
export function AreaRestrita() {
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [admin, client] = await Promise.allSettled([billingApi.adminMe(), billingApi.clientMe()]);
      if (cancelled) return;
      if (admin.status === 'fulfilled') navigate('/area-restrita/admin', { replace: true });
      else if (client.status === 'fulfilled') navigate('/area-restrita/cliente', { replace: true });
      else navigate('/area-restrita/cliente', { replace: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return <PortalLoading />;
}
