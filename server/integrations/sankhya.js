// Integração com ERP Sankhya — ESTRUTURA PREPARADA, NÃO ATIVA POR PADRÃO.
//
// Nenhum dado é simulado: enquanto as credenciais não forem configuradas, o sistema
// informa "Não configurado" e nenhuma consulta ao ERP é feita.
//
// Configuração (arquivo .env):
//   SANKHYA_BASE_URL=https://api.sankhya.com.br
//   SANKHYA_AUTH_MODE=oauth            # 'oauth' (client_credentials + X-Token) ou 'legacy' (login com token/appkey/usuário/senha)
//   SANKHYA_CLIENT_ID=...  SANKHYA_CLIENT_SECRET=...  SANKHYA_X_TOKEN=...      (modo oauth)
//   SANKHYA_TOKEN=...  SANKHYA_APPKEY=...  SANKHYA_USERNAME=...  SANKHYA_PASSWORD=...  (modo legacy)
//
// Confirme endpoints e cabeçalhos na documentação oficial (developer.sankhya.com.br)
// com o seu parceiro/consultor Sankhya antes de ativar.

const env = (k) => process.env[k] || '';

export function sankhyaConfig() {
  const mode = env('SANKHYA_AUTH_MODE') || 'oauth';
  const required = mode === 'legacy'
    ? ['SANKHYA_BASE_URL', 'SANKHYA_TOKEN', 'SANKHYA_APPKEY', 'SANKHYA_USERNAME', 'SANKHYA_PASSWORD']
    : ['SANKHYA_BASE_URL', 'SANKHYA_CLIENT_ID', 'SANKHYA_CLIENT_SECRET', 'SANKHYA_X_TOKEN'];
  const missing = required.filter((k) => !env(k));
  return { mode, required, missing, configured: missing.length === 0, baseUrl: env('SANKHYA_BASE_URL') };
}

export function sankhyaStatus() {
  const c = sankhyaConfig();
  return {
    name: 'ERP Sankhya', mode: c.mode, configured: c.configured, missing: c.missing,
    capabilities: ['Pedidos de compra (consulta)', 'Fornecedores/parceiros (consulta)', 'Notas fiscais (consulta)'],
    implemented: ['Teste de autenticação'],
    note: c.configured ? 'Credenciais presentes. Use "Testar conexão" para validar.' : 'Integração não configurada. Nenhum dado do ERP é exibido.',
  };
}

async function authenticate() {
  const c = sankhyaConfig();
  if (!c.configured) return { ok: false, message: `Não configurado. Variáveis ausentes: ${c.missing.join(', ')}` };
  const base = c.baseUrl.replace(/\/$/, '');
  let resp;
  if (c.mode === 'legacy') {
    resp = await fetch(`${base}/login`, {
      method: 'POST',
      headers: { token: env('SANKHYA_TOKEN'), appkey: env('SANKHYA_APPKEY'), username: env('SANKHYA_USERNAME'), password: env('SANKHYA_PASSWORD') },
      signal: AbortSignal.timeout(15000),
    });
  } else {
    resp = await fetch(`${base}/authenticate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Token': env('SANKHYA_X_TOKEN') },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env('SANKHYA_CLIENT_ID'), client_secret: env('SANKHYA_CLIENT_SECRET') }),
      signal: AbortSignal.timeout(15000),
    });
  }
  const text = await resp.text();
  let json = null; try { json = JSON.parse(text); } catch { /* resposta não-JSON */ }
  const token = json?.access_token || json?.bearerToken || json?.token;
  if (!resp.ok || !token) return { ok: false, status: resp.status, message: `Falha na autenticação (HTTP ${resp.status})` };
  return { ok: true, token };
}

export async function sankhyaTestConnection() {
  try {
    const r = await authenticate();
    return r.ok ? { ok: true, message: 'Autenticação realizada com sucesso no Sankhya.' } : r;
  } catch (e) {
    return { ok: false, message: `Erro de conexão: ${e.message}` };
  }
}

// Pontos de extensão para quando a integração for ativada (não implementados — nada é simulado):
// export async function fetchPurchaseOrders(filters) {}
// export async function fetchPartners(filters) {}
// export async function fetchInvoices(filters) {}
