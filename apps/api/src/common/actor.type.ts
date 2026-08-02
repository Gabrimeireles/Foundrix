/** Identifica quem está fazendo a request: conta cadastrada OU sessão anônima — nunca as duas. */
export type Actor = { userId: string; sessionKey?: undefined } | { userId?: undefined; sessionKey: string };
