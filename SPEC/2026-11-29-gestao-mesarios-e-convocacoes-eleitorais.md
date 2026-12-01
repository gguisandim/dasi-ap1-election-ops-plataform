# Gestão de Mesários, Convocações e Treinamentos Eleitorais

**Data:** 2026-11-29  
- **Status:** approved
- **SPEC Gate:** `UPDATE_SPEC`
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

## 6. Regras do incremento acadêmico

- Cadastro registra nome, título eleitoral único, zona, origem (voluntário ou convocado), contato e preferência opcional de local coerente com a zona. O histórico é derivado de convocações, treinamentos e presença. Título e contatos ficam restritos a gestores e nunca entram em eventos.
- Convocação é única por pessoa e pleito. Papel pertence ao conjunto `PRESIDENT`, `FIRST_WORKER`, `SECOND_WORKER`, `SECRETARY`. Uma reserva recebe papel e zona, sem ocupar vaga até ser ativada. Confirmação, dispensa e falta são estados distintos. Decisão de dispensa exige motivo legal, referência documental, parecer e ator autenticado com permissão de decisão.
- Geração de edital e carta disponibiliza documento acadêmico para impressão. O envio registra data e ator e entrega a carta ao inbox interno quando o cadastro tiver usuário associado. Para cadastro sem usuário associado, o operador pode baixar a carta e registrar entrega externa já realizada. Integrações com correio, e-mail externo, biometria e aplicação de penalidades ficam fora do incremento.
- Treinamentos registram módulo (`APP`, `IN_PERSON`, `MACHINE_SIMULATION`), nota de 0 a 100, data de conclusão e carga horária positiva. A atualização de um módulo para a mesma convocação preserva uma única conclusão vigente.
- Uma vaga da mesa é exclusiva por seção, pleito e papel. A seção deve pertencer ao mesmo pleito e zona. Ativação de reserva exige vaga livre ou titular dispensado ou marcado como faltoso. A substituição preserva os registros do titular.
- Presença usa assinatura textual e ator autenticado. A janela operacional abre às 07:00 no fuso `America/Sao_Paulo` na data do turno selecionado. Testes e simulação usam relógio injetável ou turno de demonstração, sem aceitar um horário arbitrário informado pelo cliente. Check-in exige convocação ativa, vínculo com a seção e registro único por turno. A composição inclui quórum, lugares vagos e ausências pendentes. Falta é registrada explicitamente a partir da abertura da janela e reserva pode preencher a vaga.
- Relatório por pleito e turno lista faltas registradas, taxa de presença com denominador explícito e certidões/certificados emitidos. Certidão de dia trabalhado exige presença. Certificado de horas complementares usa as horas dos treinamentos concluídos. Reemissão recupera o documento já registrado.
- RBAC no backend com `poll-workers.read`, `poll-workers.manage`, `poll-workers.decide` e `poll-workers.attendance`. Leitura de documentos pessoais e emissão exigem gestão. As transições registram ator e instante.

## 7. Complementos da API e interface

Além dos endpoints principais, disponibilizar referências de pleitos, turnos, zonas, locais e seções, confirmação e envio de convocação, consulta de carta e edital, ativação de reserva, registro de falta, emissão e consulta de certificados e relatório por turno. As telas cobrem cadastro, convocações e documentos, treinamentos, composição/check-in e relatório. A interface oferece estados de carregamento, erro, vazio e permissão negada.

## 8. Validação

- Unitários para regras de transição, datas, quórum e elegibilidade de documentos.
- Integração para exclusividade de vagas, persistência de presença e autorização.
- E2E para cadastrar, convocar, decidir dispensa, registrar presença, ativar reserva e emitir documentos em ambiente com banco.
- Executar os checks de especificação, fronteiras, tipos, lint, testes, build e schema Prisma. Registrar as validações de infraestrutura efetivamente realizadas.
