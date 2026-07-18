# Contract: Auth & Sessão

Módulo: `apps/api/src/modules/auth`. Cobre login/refresh (JWT access 15min +
refresh httpOnly rotacionado) e a criação/expiração de sessão anônima usada
pelo Studio antes de cadastro (FR-018).

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/auth/register` | pública | Cria conta (email/senha). Retorna access token + seta cookie de refresh. |
| `POST` | `/auth/login` | pública | Autentica; mesma resposta de `register`. |
| `POST` | `/auth/refresh` | cookie de refresh | Rotaciona o refresh token; detecta reuso (token já usado reapresentado) e revoga toda a família de `Session` — resposta 401 nesse caso. |
| `POST` | `/auth/logout` | access token | Revoga a `Session` atual. |
| `POST` | `/auth/anonymous-session` | pública | Cria uma `sessionKey` para uso no Studio sem cadastro; expira em 24h (FR-018) — TTL aplicado por job de limpeza, não por checagem síncrona em cada request. |

**Erros a cobrir em teste de integração**: refresh token reutilizado (401 +
família revogada), login com senha incorreta (401), registro com e-mail
já existente (409).
