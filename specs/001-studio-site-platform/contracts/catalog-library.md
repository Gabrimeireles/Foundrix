# Contract: Catálogo (Site) e Biblioteca

Módulo: `store` (catálogo + clique de marketplace) e endpoint de biblioteca
(pode viver em `store` ou em módulo próprio — decisão de `/speckit-tasks`).
Cobre User Story 3 (P3) e User Story 7 (P7), já refletindo a correção 2
(catálogo sem checkout interno).

## Catálogo (`store`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/store/products` | pública | Lista produtos prontos (foto, descrição, preço, disponibilidade informativa) — FR-012. Nenhum endpoint de carrinho/checkout existe para este recurso. |
| `GET` | `/store/products/:id` | pública | Detalhe do produto, incluindo `marketplaceUrl`. |
| `POST` | `/store/products/:id/click` | pública (best-effort) | Registra um `ProductClickEvent` (FR-013) antes do frontend abrir `marketplaceUrl` em nova aba. **Falha nesta chamada nunca deve bloquear o redirecionamento** — o frontend abre a URL independentemente da resposta. |

## Biblioteca

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/library` | pública | Lista peças já impressas com filtros `category`, `material`, `style` (FR-011, query params opcionais e combináveis). |
| `GET` | `/library/:id` | pública | Detalhe da peça — nunca expõe dados de identificação do cliente que a encomendou. |

**Erros a cobrir em teste de integração**: filtro combinado que não retorna
resultados (200 + lista vazia, não erro), clique em produto inexistente
(404), clique registrado não impede nem atrasa a resposta de redirecionamento
no frontend (verificar via teste de integração do fluxo, não só da rota).
