# Plano de entrega — fluxo de resposta a incidentes

SPEC Gate: NEW_SPEC. Evidência: a SPEC normativa `SPEC/2026-11-29-incident-response-workflow.md` foi aprovada no commit `c23fef8` antes da implementação. Objetivo: acompanhar um ticket da triagem ao fechamento com histórico de escalonamento e entrega de notificações.

Fases: backend Prisma e API no plugin incidents; publicação de eventos e entrega pelos canais configurados; painel e detalhe no cliente; testes unitários e E2E do workflow, com medição de cobertura; README, validações, medição e commits locais. Orquestração, implementação, testes e revisão: `model-unavailable` (a ferramenta não expõe o identificador solicitado pelo repositório).

Aceite: aplicar a migration em banco de teste, verificar rotas e permissões, filtrar por estado e prioridade, registrar e entregar notificações com transportes de teste. No-go: perda de comunicação em falha, exposição de credenciais, regressão das rotas existentes ou falta de validação do fluxo. Falhas globais históricas da conciliação são OUT_OF_SCOPE.
