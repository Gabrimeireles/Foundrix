const DELAY_LABEL: Record<string, string> = {
  "1h": "Sua peça ainda está esperando por você",
  "24h": "Não esqueça da sua peça personalizada",
  "72h": "Últimos dias para fechar seu pedido",
  "7d": "Seu orçamento expirou — mas ainda dá tempo"
};

export function recallEmailSubject(delayLabel: string): string {
  return DELAY_LABEL[delayLabel] ?? "Sua peça personalizada Foundrix";
}

export function recallEmailHtml(reopenUrl: string, delayLabel: string): string {
  const isExpired = delayLabel === "7d";
  const body = isExpired
    ? "Seu orçamento expirou, mas preparamos um link exclusivo pra você continuar de onde parou, com um novo prazo de validade."
    : "Você chegou até o preview 3D da sua peça personalizada — falta só o orçamento e o pagamento pra colocá-la em produção.";

  return `
    <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#1A1D23">${recallEmailSubject(delayLabel)}</h2>
      <p style="color:#565C66">${body}</p>
      <a href="${reopenUrl}" style="display:inline-block;background:#FF6A00;color:#fff;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none;margin-top:12px">
        Continuar meu pedido
      </a>
    </div>
  `;
}
