---
Title: Fluxo de Resposta a Incidentes
Domain: operations/incidents-response
Status: implemented
SPEC Gate: NEW_SPEC
---

# Visão Geral
Especificação para um workflow completo de resposta a incidentes que inclui triagem, escalonamento, comunicação e fechamento, integrando o Event Bus e notificações por email.

## Modelo operacional

- Um ticket pertence a um incidente existente e registra título, descrição,
  prioridade, responsável, criador, data de fechamento e motivo de fechamento.
- O ciclo de vida aceito é `OPEN`, `TRIAGED`, `ESCALATED` e `CLOSED`.
  `CLOSED` é terminal.
- Elevação para `ESCALATED` exige motivo e cria um `EscalationStep` imutável
  com nível, ator, motivo e data.
- A criação, atualização e fechamento registram mensagens em uma outbox
  `CommunicationLog` para `EMAIL`, `SLACK` e `EVENT_BUS`. Cada mensagem
  preserva payload seguro, tentativas, próxima tentativa, erro e data de envio.

## API e autorização

- `GET /incidents/tickets` lista tickets filtrando por estado, prioridade e
  incidente, com paginação.
- `POST /incidents/tickets` cria ticket para incidente existente.
- `GET /incidents/tickets/:id` retorna detalhe, escalonamentos, comunicações e
  ações permitidas.
- `PATCH /incidents/tickets/:id` permite triagem, atribuição ou escalonamento.
- `POST /incidents/tickets/:id/close` fecha o ticket com motivo obrigatório.
- Leitura requer `incidents.read`; criação requer `incidents.create`; edição e
  escalonamento requerem `incidents.update`; fechamento requer `incidents.close`.

## Entrega de comunicações

- A entrega é executada por serviço interno, sem BullMQ, Temporal ou nova
  dependência nesta versão.
- `EVENT_BUS` publica o evento tipado pela infraestrutura existente.
- `SLACK` usa webhook HTTPS quando `INCIDENT_TICKETS_SLACK_WEBHOOK_URL` estiver
  configurada.
- `EMAIL` usa a API HTTPS do Resend quando `RESEND_API_KEY`,
  `INCIDENT_TICKETS_EMAIL_FROM` e `INCIDENT_TICKETS_EMAIL_TO` estiverem
  configuradas.
- Configuração ausente mantém a mensagem pendente e registrável, sem expor
  segredo. Falhas incrementam tentativas e preservam o erro seguro.

## Interface

- Rotas sob `/incidents/tickets`, `/incidents/tickets/new` e
  `/incidents/tickets/:id`.
- A listagem permite filtro por estado e prioridade e oferece criação.
- O detalhe permite triagem, escalonamento, atribuição e fechamento conforme
  as ações retornadas pela API, mostrando histórico e comunicações.

## Critérios de Aceitação
- [x] Modelos Prisma criados e migration aplicada.
- [x] Serviço de workflow implementado e testado.
- [x] API de tickets funcional e autorizada.
- [x] UI de listagem e detalhes de tickets.
- [x] Comunicações registradas em todos os eventos e entregues aos canais configurados.
- [x] Cobertura dos serviços novos maior ou igual a 80%.
- [x] README do plugin atualizado.
