// Canais de entrega de notificações.
// Somente o canal "inapp" está implementado. E-mail e Microsoft Teams têm a estrutura
// pronta, mas permanecem DESATIVADOS até serem configurados e implementados — nada é simulado.

export const channels = {
  inapp: { name: 'Notificações no sistema', enabled: true, implemented: true },
  email: {
    name: 'E-mail (SMTP)', implemented: false,
    get enabled() { return false; },
    configured: () => Boolean(process.env.SMTP_HOST),
    requires: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
    // send: async (user, notification) => { ... implementar com nodemailer quando habilitado }
  },
  teams: {
    name: 'Microsoft Teams (Webhook/Graph)', implemented: false,
    get enabled() { return false; },
    configured: () => Boolean(process.env.TEAMS_WEBHOOK_URL),
    requires: ['TEAMS_WEBHOOK_URL'],
    // send: async (user, notification) => { ... implementar quando habilitado }
  },
};

export async function dispatchExternal(/* user, notification */) {
  // Ponto único de extensão: quando email/teams forem implementados, enviar aqui.
  return [];
}

export function channelStatus() {
  return Object.entries(channels).map(([key, c]) => ({
    key, name: c.name, implemented: c.implemented, enabled: c.enabled,
    configured: typeof c.configured === 'function' ? c.configured() : true,
    requires: c.requires || [],
  }));
}
