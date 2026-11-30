# Gestão de Mesários, Convocações e Treinamentos Eleitorais

**Data:** 2026-11-29  
**Status:** proposed  
**SPEC Gate:** `NEW_SPEC`  
**Plugin:** `plugins/operations/poll-workers`  
**Package:** `@eops/plugin-poll-workers`  
**Rotas web:** `/poll-workers`  
**Rotas API:** `/api/poll-workers`  

## 1. Contexto

A força de trabalho cidadã (mesários, presidentes de mesa, secretários e administradores de prédio) é o pilar operacional das seções eleitorais. A plataforma necessita de um módulo específico para gerenciar convocações, pedidos de dispensa motivada, controle de presença em treinamentos presenciais e a distância, formação da composição de mesa receptora e check-in de comparecimento às 7h da manhã da votação.

## 2. Escopo

- Cadastro de voluntários e convocados vinculados a títulos eleitorais e zonas;
- Geração e envio de editais de convocação e cartas convocatórias;
- Registro de pedidos de justificativa/dispensa de convocação com parecer do juiz eleitoral;
- Gestão de trilhas de capacitação (aplicativo Mesário, treinamento presencial e simulado de urna);
- Alocação por seção: Presidente de Mesa, 1º Mesário, 2º Mesário e 1º Secretário;
- Check-in matinal do dia da eleição com detecção precoce de ausências para convocação de mesários de reserva;
- Emissão de certidões de dias trabalhados e certificados de horas complementares.

## 3. Entidades de Persistência

- `PollWorker`: registro do mesário com dados de contato, preferência de local e histórico eleitoral;
- `PollWorkerSummons`: convocação oficial para o pleito com status (`SUMMONED`, `CONFIRMED`, `DISPENSED`, `NO_SHOW`);
- `PollWorkerTraining`: módulo de treinamento concluído com nota e data de conclusão;
- `TableAssignment`: atribuição do papel na mesa receptora de votos;
- `CheckinAttendance`: registro biométrico ou por assinatura de presença às 7h do domingo.

## 4. Endpoints Principais

```http
GET    /api/poll-workers
POST   /api/poll-workers
GET    /api/poll-workers/summons
POST   /api/poll-workers/summons
POST   /api/poll-workers/summons/:id/dispense
GET    /api/poll-workers/trainings
POST   /api/poll-workers/trainings/record
GET    /api/poll-workers/sections/:sectionId/composition
POST   /api/poll-workers/sections/:sectionId/checkin
```

## 5. Critérios de Aceite

1. Convocação exige zona, pleito e papel definido na mesa receptora.
2. Dispensa exige motivo legal anexado e decisão formal registrada.
3. Check-in operacional matinal atualiza quórum mínimo de abertura da seção (mínimo 2 membros para iniciar).
4. Relatório consolida taxa de comparecimento, faltosos para aplicação de penalidade eleitoral e certificados emitidos.
