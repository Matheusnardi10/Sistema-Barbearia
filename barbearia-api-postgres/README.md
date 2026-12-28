# API de Agendamento – Barbearia (barbeiro único)

Node.js + Express + PostgreSQL (biblioteca `pg`).

## Como rodar (Windows / VS Code)

1. Crie o banco `barbearia` no pgAdmin (separado de qualquer outro banco).
2. Copie `.env.example` para `.env` e preencha `DB_PASSWORD` (senha do usuário `postgres`) e `ADMIN_KEY`.
3. No terminal do VS Code:

```bash
npm install
npm run setup    # cria as tabelas (schema.sql) e dados de exemplo
npm run dev      # http://localhost:3000
npm test         # testes da lógica de horários
```

Teste: abra `http://localhost:3000/api/services` no navegador.

> Se o PowerShell bloquear o npm, use `npm.cmd` no lugar de `npm`.

## Como funciona o cálculo de horários

`src/utils/slots.js` (função pura, testada): para cada horário do expediente, o serviço
precisa **caber inteiro** sem encostar em almoço, bloqueios ou agendamentos já marcados.
Se a data for hoje, só aparecem horários após `agora + antecedência mínima`.

Ao criar o agendamento, o servidor **revalida** o horário, e o próprio PostgreSQL recusa
horários sobrepostos (exclusion constraint em `schema.sql`), mesmo com cliques simultâneos.

## Rotas públicas (cliente)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/shop` | nome e expediente |
| GET | `/api/services` | serviços ativos |
| GET | `/api/availability?date=YYYY-MM-DD&serviceId=1` | horários livres |
| POST | `/api/appointments` | cria agendamento e devolve `whatsappUrl` |

Exemplo de POST:
```json
{ "serviceId": 1, "date": "2026-11-20", "time": "14:30",
  "clientName": "João", "clientPhone": "(15) 99999-9999" }
```

## Rotas do barbeiro (header `x-admin-key: SUA_CHAVE`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/admin/appointments?date=` ou `?from=&to=` | agenda |
| PATCH | `/api/admin/appointments/:id` | `{ "status": "cancelado" \| "concluido" \| "confirmado" }` |
| GET/POST | `/api/admin/blocks` | bloqueios (`{date, start, end, reason}`; sem start/end = dia todo) |
| DELETE | `/api/admin/blocks/:id` | remove bloqueio |
| GET/POST/PUT/DELETE | `/api/admin/services` | serviços (DELETE só desativa) |
| GET/PUT | `/api/admin/settings` | nome, WhatsApp (ex.: 5515999999999), expediente, intervalo, antecedência |

## Próximos passos
1. Executar testes de integração com PostgreSQL.
2. Evoluir a autenticação por chave para sessões ou JWT e aplicar medidas de segurança antes de publicar o sistema.
