# Retomada da contingência eleitoral

## Objetivo

Concluir o plugin de contingência, incluindo o ciclo do chamado, a troca de urna de reserva e a gestão de suprimentos críticos.

## SPEC Gate

`EXISTING_SPEC_OK` — [SPEC aprovada](../../SPEC/2026-11-29-contingencia-suprimentos-e-urnas-reserva.md), incorporada em `3279917` antes da recuperação de código.

## Fases

| Fase | Arquivos previstos | Responsável |
| --- | --- | --- |
| Recuperação e revisão | SPEC, migração, schema, permissões, eventos, auditoria e arquivos parciais do plugin | Orquestração no Codex, GPT-6 |
| Backend | Servidor do plugin, composição API e integração pública do inventário | Agente de implementação no Codex, GPT-6 |
| Frontend | Cliente, rotas, estilos e registro web do plugin | Agente de implementação no Codex, GPT-6 |
| Testes | Testes junto às unidades e serviços, fluxo em `tests/e2e/flows/` | Agente de testes no Codex, GPT-6 |
| Entrega | Lockfile, validações, commits locais e medição LOC | Orquestração no Codex, GPT-6 |

Os agentes desta sessão herdam o modelo do Codex. Os modelos de referência do OpenCode e a configuração Astra low não estão disponíveis neste despacho.

## Aceite e validação

- Cobrir abertura, triagem, despacho, troca, restauração, ata e cancelamento com autorização no backend.
- Demonstrar exclusividade da reserva, atomicidade do estoque e proteção dos dados de signatários.
- Conferir rotas, filtros, estados da interface e indicadores com dados da API.
- Executar SPEC check, fronteiras, typecheck, lint, testes, build, validação do Prisma e E2E com infraestrutura disponível.
- Condicionar o commit de implementação a verificações do escopo, com registro de bloqueios externos. Alteração em contrato normativo exige decisão antes de avançar.
