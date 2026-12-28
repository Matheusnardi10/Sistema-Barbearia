# Sistema de Agendamento para Barbearia

Aplicação web full stack desenvolvida como projeto pessoal de portfólio. Simula a gestão de horários de uma barbearia com um profissional, sem vínculo com uma empresa real.

## Demonstração do sistema

### Painel administrativo

![Painel administrativo](docs/painel-admin.webp)

### Página de agendamento

![Página de agendamento](docs/agendamento-desktop.webp)

### Versão responsiva

<img src="docs/agendamento-mobile.webp" alt="Agendamento pelo celular" width="320">

## Funcionalidades

| Cliente | Painel administrativo |
| --- | --- |
| Consultar serviços e preços | Visualizar agenda |
| Selecionar data e horário disponível | Confirmar, cancelar ou concluir agendamentos |
| Confirmar agendamento | Cadastrar, editar e desativar serviços |
| Abrir WhatsApp se configurado | Registrar bloqueios e configurar expediente |

## Tecnologias e arquitetura

- **Front-end:** Angular, TypeScript, HTML e CSS; interface responsiva.
- **Back-end:** Node.js, Express, API REST e validação de entradas.
- **Banco de dados:** PostgreSQL, consultas parametrizadas e restrição contra sobreposição de agendamentos.
- **Testes:** Node.js Test Runner (regras de horários e validação).

```mermaid
flowchart LR
  U[Cliente e barbeiro] --> A[Angular]
  A -->|HTTP / JSON| B[API REST Express]
  B --> C[(PostgreSQL)]
```

## Executar localmente

Pré-requisitos: Node.js 24, npm e PostgreSQL. No pgAdmin, crie um banco vazio chamado `barbearia`.

### 1. API

No PowerShell, a partir da raiz do projeto:

```powershell
cd barbearia-api-postgres
Copy-Item .env.example .env
npm.cmd ci
```

Edite o `.env`: configure a senha do seu usuário do PostgreSQL em `DB_PASSWORD` e crie uma chave exclusiva em `ADMIN_KEY`. Nunca publique esse arquivo.

```powershell
npm.cmd run setup
npm.cmd run dev
```

Teste a API em http://localhost:3000/api/health e http://localhost:3000/api/services.

### 2. Front-end

Abra outro terminal na raiz do projeto:

```powershell
cd barbearia-web
npm.cmd ci
npm.cmd start
```

- Agendamento: http://localhost:4200/
- Painel administrativo: http://localhost:4200/admin (use a chave `ADMIN_KEY` definida localmente).

### 3. Testes

```powershell
cd barbearia-api-postgres
npm.cmd test
```

Os testes unitários cobrem horários livres, dia fechado, duração, conflitos, intervalo, antecedência, formato de data e validação de entradas. Use dados fictícios para testar.

Para compilar o front-end, execute `npm.cmd run build` na pasta `barbearia-web`. Para executar seus testes, use `npm.cmd test -- --watch=false`.

## Estrutura

```text
barbearia-api-postgres/
  schema.sql
  scripts/
  src/
    middleware/
    routes/
    services/
    utils/
  test/
barbearia-web/
  src/app/
    admin/
    booking/
```

Consulte [as rotas da API](barbearia-api-postgres/README.md) para detalhes dos endpoints.

## Estado do projeto

Protótipo para demonstração local. A autenticação administrativa utiliza uma chave simples; antes de uso em produção, são necessários autenticação mais robusta, HTTPS, limites de requisição, proteção de dados pessoais e testes de integração com o banco. Não há credenciais, dados de clientes ou imagens de uma barbearia real no repositório.
