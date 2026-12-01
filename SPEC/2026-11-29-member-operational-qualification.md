# Habilitação operacional de integrante

## Status

`implemented`

## Objetivo

Registrar capacitações com validade por integrante de campo e verificar se as pessoas selecionadas para uma alocação atendem a todos os requisitos declarados. O operador deve conseguir identificar qual pessoa precisa obter ou renovar qual capacitação.

## Escopo

O plugin Field Teams é responsável pelas capacitações e pela sua verificação na criação de `FieldAllocation`. O catálogo de especialidades já existente fornece os identificadores e nomes das capacitações. Cada vínculo de capacitação tem validade própria e é independente do vínculo de especialidade utilizado por cobertura, turnos e despachos.

Requisitos de habilitação são selecionados na própria alocação. Rotas, tarefas, turnos e despachos continuam com suas regras de negócio existentes. Documentos comprobatórios, catálogos adicionais, notificações de vencimento e revalidação retroativa de alocações estão fora do escopo.

## Cadastro e validade

- Cada integrante pode ter uma capacitação por especialidade, identificada por `specialtyId`, com `validUntil` obrigatório. O valor é uma data real no formato `YYYY-MM-DD`, válida até o fim desse dia em UTC. Uma capacitação vencida pode permanecer registrada e ser exibida.
- A consulta de detalhe de integrante retorna `qualifications` com identificador, dados da especialidade e validade. O detalhe apresenta o nome e a data de validade, inclusive para capacitações vencidas.
- A edição usa o `PATCH /field-teams/members/:id` existente com `qualifications` opcional. Quando informado, o campo é a lista completa de vínculos `{ specialtyId, validUntil }`, limitada a 100 itens com IDs únicos. Uma lista vazia remove todos e um campo omitido preserva os vínculos. A gravação valida duplicatas, datas e referências antes de alterar os dados. A manutenção usa a permissão existente `fieldTeams.manage`.
- Novas capacitações e novos requisitos usam especialidades ativas. A desativação no catálogo preserva o vínculo já registrado e possibilita consultar ou remover esse vínculo.

## Requisitos de alocação

- A criação de alocação aceita `requiredQualificationIds`, lista opcional de até 100 IDs únicos de especialidade. A alocação persiste os requisitos aceitos e os retorna na listagem. Omissão ou lista vazia preserva as regras de alocação existentes. Alocações anteriores são tratadas como sem requisitos.
- Com integrante explícito, verifica-se o integrante indicado. Em alocação apenas de equipe, verificam-se todos os integrantes `AVAILABLE` selecionados pelo fluxo de alocação. Uma alocação apenas de equipe com requisitos e sem integrantes selecionáveis é incompatível.
- Cada integrante verificado precisa de todas as capacitações exigidas, válidas até o dia UTC de `endsAt`. Quando o término é omitido, usa-se o dia UTC de `startsAt`. Igualdade com a data de validade atende ao requisito. Com requisitos informados, um término anterior ao início gera erro de validação.
- A API fornece `POST /field-teams/allocations/qualification-check` com a permissão `fieldTeams.manage` e o mesmo corpo utilizado na criação. A pré-checagem é somente leitura e usa o mesmo cálculo aplicado na gravação. A resposta é `{ eligible, incompatibilities }`. Cada item de incompatibilidade indica `code` e, quando aplicável, `memberId`, `memberName`, `specialtyId`, `specialtyName` e `validUntil` para vencimento.
- Os códigos são `MISSING_QUALIFICATION`, `EXPIRED_QUALIFICATION` e `NO_ELIGIBLE_MEMBERS`. A criação verifica novamente as condições e retorna HTTP 409 com os motivos estruturados quando houver incompatibilidade. O bloqueio não grava a alocação, não muda disponibilidade e não emite o evento de sucesso. Para alocação com requisitos, a verificação definitiva, criação e atualização de disponibilidade ocorrem na mesma transação serializável. Um conflito de serialização deve retornar HTTP 409 com mensagem que permita repetir a operação após rever a compatibilidade. O evento de sucesso é emitido após o commit.
- O formulário de alocação permite selecionar requisitos e consultar a compatibilidade antes de salvar. Para cada incompatibilidade, apresenta a pessoa, a capacitação e a condição ausente ou vencida, com a data de validade quando disponível. Para equipe sem integrantes selecionáveis, explica a ausência de pessoas elegíveis. O formulário apresenta também incompatibilidades retornadas na tentativa de salvar.

## Critérios de aceite

1. A capacidade de cadastrar, renovar e remover o vínculo está disponível no detalhe do integrante para operadores autorizados. Opções e datas inválidas são rejeitadas sem alteração parcial.
2. Uma capacitação ausente ou vencida bloqueia a alocação quando exigida, com motivo por pessoa e por capacitação. O último dia de validade é aceito e a verificação usa a data de operação.
3. A pré-checagem e a criação concordam para os mesmos dados. Mudanças ocorridas depois da pré-checagem são consideradas no envio definitivo.
4. Alocação individual e de equipe respeitam o conjunto de pessoas efetivamente selecionado. Alocação de equipe sem pessoas selecionáveis apresenta motivo explícito quando possui requisitos.
5. A listagem devolve os requisitos definidos na criação. Registros anteriores e novas alocações sem requisitos continuam operando pelo fluxo existente.

## Validação

- Testes unitários no plugin para calendário, casos de ausência, vencimento, validade inclusiva e seleção de equipe.
- Testes de serviço no plugin para a validação definitiva, ausência de efeitos no bloqueio e preservação da alocação sem requisitos. A aplicação da migration e a integração com banco real dependem de banco de teste disponível.
- Validação do fluxo de detalhe de integrante e formulário de alocação. A execução E2E depende do ambiente de teste com aplicação e banco inicializados.
- Executar as verificações de SPEC, fronteiras, tipos, lint, testes e build e registrar as pendências reais de infraestrutura.

## Evidência da implementação

- Implementação e testes no commit `2f89b0d`.
- Fronteiras, tipos, lint e build validados. A suíte automatizada passou com 842 testes.
- Schema validado e migration aplicada ao PostgreSQL local de teste. O fluxo E2E passou no Microsoft Edge com API e banco reais, cobrindo cadastro e renovação, pré-checagem visual e bloqueio e revalidação na API.
