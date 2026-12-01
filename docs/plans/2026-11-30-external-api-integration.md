# Plano de entrega — integração externa nacional

## Objetivo

Criar o plugin `external-api` para ingestão idempotente, auditável e segura de
cadastros, resultados e estatísticas eleitorais de fornecedor configurável.

## SPEC Gate

`UPDATE_SPEC`. A SPEC aplicável é
`SPEC/2026-11-29-external-api-integration.md`, aprovada no commit `15ad807`
antes da implementação.

## Fases e arquivos

1. Persistência: `schema.prisma`, migration, permissões, seed e contratos de
   Event Bus.
2. Plugin: `plugins/integrations/external-api/` com cliente HTTP, normalizador,
   serviço, worker, DTOs, controller e módulo Nest.
3. Composição: `apps/api/src/app.module.ts`, package exports e registry web.
4. Cliente: manifest, service de API e páginas de operação/detalhe com CSS
   module.
5. Testes: unidade de normalização/cliente/serviço/worker, carga de 10.000
   itens e E2E de autorização e ciclo manual.
6. Entrega: README, SPEC, métricas LOC, validações e commits atômicos.

## Critérios de aceite

- Somente URL HTTPS configurada; segredo nunca persiste ou retorna.
- Upsert e hash tornam reprocessamento idempotente.
- Item inválido não cancela lote; falha de transporte encerra log com segurança.
- Worker evita sobreposição e expõe execução controlável em teste.
- API, UI e RBAC seguem a SPEC; fronteiras de workspace permanecem válidas.
- Carga de 10.000 registros, testes e validações aplicáveis passam.

## Riscos e go/no-go

- Não há fornecedor real autorizado para teste: usar servidor/mock de fetch em
  testes, nunca inventar URL pública.
- Falta de configuração é estado operacional esperado, não erro de startup.
- Não fazer push sem solicitação específica do usuário.
- Go somente após migration, segurança de payload, testes de carga e revisão
  de staging sem credenciais.

## Modelo

Ferramenta não expõe o identificador completo: `model-unavailable`.
