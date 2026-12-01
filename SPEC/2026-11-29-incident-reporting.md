---
Title: Relato de Incidentes e Gestão de Alertas
Domain: operations/incidents
Status: approved
SPEC Gate: UPDATE_SPEC
---

# Visão Geral
Esta SPEC estende o plugin existente `incidents` com alertas persistentes e
políticas configuráveis de escalonamento. O CRUD, a fila, os filtros, o
dashboard e o Event Bus de incidentes existentes permanecem a base do domínio.

## Requisitos de Alto Impacto
- Modelos Prisma para `Alert` e `EscalationPolicy`, relacionados a incidentes;
  `Incident` já existe e não será duplicado.
- Uma política ativa por severidade define minutos até o alerta e nível-alvo
  (1 a 3). A política padrão é aplicada somente na abertura de incidente.
- Um alerta é criado uma única vez por incidente/política quando a varredura
  encontra incidente ativo sem reconhecimento após o prazo. A varredura é
  manual por endpoint e pode ser agendada pela infraestrutura.
- Endpoints REST para listar e reconhecer alertas, além de CRUD de políticas;
  eventos tipados `incident.alert_created` e `incident.alert_acknowledged`.
- Dashboard de incidentes mostra alertas abertos; a UI oferece filtros de
  incidentes já existentes, sem duplicar uma central visual.
- Testes unitários e E2E para política, deduplicação, RBAC e alertas.

## Critérios de Aceitação
- [ ] Migração cria alertas e políticas sem alterar incidentes existentes.
- [ ] API cria, lista e reconhece alertas, respeitando RBAC.
- [ ] Varredura cria alerta e escala incidente somente uma vez por política.
- [ ] UI existente exibe filtros e contagem real de alertas abertos.
- [ ] Testes cobrem regras críticas e documentação do plugin é atualizada.
