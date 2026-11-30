# Auditoria de Integridade e Votação Paralela das Urnas Eletrônicas

**Data:** 2026-11-29  
**Status:** `implemented`  
**SPEC Gate:** `UPDATE_SPEC`  
**Plugin:** `plugins/operations/urna-integrity`  
**Package:** `@eops/plugin-urna-integrity`  
**Rotas web:** `/urna-integrity`  
**Rotas API:** `/api/urna-integrity`  

## 1. Contexto e Motivação

A integridade do processo eleitoral eletrônico depende da auditabilidade ponta a ponta dos equipamentos de votação antes, durante e após o pleito. No processo eleitoral brasileiro (Resoluções TSE nº 23.673 e 23.736), a verificação de autenticidade e integridade dos sistemas é garantida por dois procedimentos fundamentais:
1. **Cerimônia de Lacração e Assinatura Digital dos Sistemas**: geração e depósito de resumos criptográficos (hashes SHA-512) dos binários executáveis das urnas.
2. **Teste de Integridade das Urnas Eletrônicas (Votação Paralela)**: realizado no dia da eleição, sob filmagem e auditoria externa contínua, onde urnas sorteadas na véspera são submetidas a uma votação simulada com cédulas de papel preenchidas por representantes dos partidos e sociedade civil, registrando e comparando a votação em sistema paralelo contra o Boletim de Urna (BU) e o Registro Digital do Voto (RDV) emitidos pela urna.
3. **Teste de Autenticidade em Seção Eleitoral com Biometria**: teste adicional realizado na própria seção eleitoral com eleitores reais voluntários após a votação regular.

Hoje a plataforma dispõe de monitoramento de transmissão e inventário de urnas, mas não possui um módulo dedicado para orquestrar e registrar formalmente as sessões de auditoria, batimento de votos da votação paralela e conferência criptográfica de hashes de software.

## 2. Escopo e Fronteiras

### 2.1 Escopo
- Cadastro e auditoria de **Sessões de Teste de Integridade** por pleito e zona;
- Registro de **Cerimônias de Lacração e Hashes Oficiais** de pacotes de software;
- Execução de **Votação Paralela**: inserção de lotes de cédulas de papel auditadas, digitação na urna e conferência contínua;
- **Reconciliação e Batimento**: comparação automatizada entre votos digitados e votos computados na urna (discrepância zero esperada);
- **Teste de Autenticidade em Seção Eleitoral** com validação biométrica de voluntários;
- Dashboard com indicadores de conformidade de integridade, divergências e relatório formal de auditoria;
- Eventos de domínio integrados ao Event Bus.

### 2.2 Fronteiras
- `inventory` continua proprietário do cadastro físico e número de série da urna;
- `polling-places` continua proprietário da seção e zona eleitoral;
- `urna-integrity` é proprietário das sessões de auditoria, lotes de cédulas simuladas, logs de verificação de hash e atas de auditoria.

## 3. Modelo Operacional e Estados

### 3.1 Ciclo de Vida da Sessão de Integridade
```text
SCHEDULED → PREPARATION → VOTING → RECONCILING → CONCLUDED
    └──────────────┴────────────────────────────→ INVALIDATED
```

Regras:
1. Cada urna sorteada possui no máximo uma sessão de integridade ativa.
2. `PREPARATION` exige a verificação prévia de zerésima e confirmação de hash oficial.
3. `VOTING` permite a digitação ordenada de cédulas auditadas.
4. `RECONCILING` confronta o total de votos por candidato/partido/branco/nulo digitados nas cédulas com o Boletim de Urna gerado.
5. `CONCLUDED` exige divergência zero (100% de coincidência) ou justificativa técnica circunstanciada assinada por auditor responsável.

## 4. Persistência

Entidades:
- `UrnaIntegrityAudit`: registro da sessão com pleito, zona, seção, número de série da urna, modalidade (`PARALLEL_VOTING` ou `SECTION_BIOMETRIC`), status, operador e auditor responsável.
- `MockBallotBatch`: lote de cédulas de papel pré-preenchidas com totalizador esperado por candidato.
- `UrnaHashVerification`: registro de checagem do hash SHA-512 do pacote de software instalado na urna comparado ao digest oficial do repositório de lacração.
- `UrnaIntegrityFinding`: anotação ou discrepância detectada durante o teste.

## 5. Endpoints da API

```http
GET    /api/urna-integrity/dashboard
GET    /api/urna-integrity/sessions
POST   /api/urna-integrity/sessions
GET    /api/urna-integrity/sessions/:id
PATCH  /api/urna-integrity/sessions/:id
POST   /api/urna-integrity/sessions/:id/verify-hash
POST   /api/urna-integrity/sessions/:id/batches
POST   /api/urna-integrity/sessions/:id/votes
POST   /api/urna-integrity/sessions/:id/reconcile
POST   /api/urna-integrity/sessions/:id/conclude
GET    /api/urna-integrity/sealing-digests
POST   /api/urna-integrity/sealing-digests
```

## 6. Interface do Usuário

Rotas do cliente:
- `/urna-integrity`: painel com status das urnas sorteadas, percentual de conclusão e alertas;
- `/urna-integrity/sessions`: listagem filtrável por pleito, modalidade e estado;
- `/urna-integrity/sessions/new`: abertura de auditoria de urna;
- `/urna-integrity/sessions/:id`: cockpit operacional de auditoria com batimento em tempo real e visualizador de zerésima;
- `/urna-integrity/digests`: catálogo de hashes e certificados da cerimônia de lacração.

## 7. Critérios de Aceite

1. Usuário com permissão `urna-integrity.create` abre sessão de auditoria para urna sorteada.
2. Verificação de hash valida o SHA-512 da urna contra o digest oficial e detecta divergências.
3. Votação paralela permite registrar cédulas de teste e computa votos simulados.
4. Reconciliação compara votos manuais com os dados extraídos da urna e identifica qualquer discrepância.
5. Encerramento gera ata auditável com assinaturas digitais do operador e auditor.
6. Permissões RBAC (`urna-integrity.read`, `urna-integrity.manage`, `urna-integrity.audit`) validadas no backend.
7. Testes unitários cobrem serviços, reconciliação e RBAC; suite E2E cobre ciclo completo.

## 8. Contratos de segurança e assinatura

- O digest oficial e o digest observado usam SHA-512 hexadecimal de 128
  caracteres; qualquer formato diferente é recusado antes da persistência.
- A conclusão exige assinatura do operador e auditor distintos, armazenadas como
  referências de assinatura (`operatorSignature`, `auditorSignature`), nunca
  como segredo criptográfico privado.
- A reconciliação preserva total esperado, total computado e divergências por
  chave de voto. Uma divergência cria finding imutável e impede conclusão sem
  justificativa técnica assinada.
