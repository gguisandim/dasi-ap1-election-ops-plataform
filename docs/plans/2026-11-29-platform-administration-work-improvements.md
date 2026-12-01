# Plano de Execução — Conclusão e Validação da Administração e Gestão de Trabalho

Data: 2026-11-29
Papel: Orquestrador (`google/gemini-3.8-flash`)
SPEC Gate: `EXISTING_SPEC_OK`
SPEC normativa: `SPEC/2026-10-05-platform-administration-work-improvements.md`

## 1. Objetivo

Consolidar e validar a entrega normativa dos módulos afetados pela SPEC de melhorias de administração e gestão de trabalho:
- `plugins/system/access-control` (RBAC, papéis, catálogo e permissões efetivas)
- `plugins/operations/tasks` (subtarefas, checklists internos, rótulos, marcos, filtros salvos, lote e carga de trabalho)
- `plugins/operations/preparation-checklists` (readiness score, bloqueadores críticos, prazos e versionamento de templates)

A base técnica já foi implementada e conta com 58 testes unitários passando. O objetivo desta fase é cobrir os fluxos ponta a ponta com teste E2E dedicado, verificar conformidade com os 37 critérios de aceitação e atualizar o status da SPEC para `implemented`.

## 2. Fases de Execução

1. **Preflight e Verificação Unitária**:
   - Rodar testes unitários dos 3 plugins afetados;
   - Checar fronteiras arquiteturais (`npm run check:boundaries`);
   - Checar tipagem (`npm run typecheck`) e lint (`npm run lint`).
2. **Criação de Teste E2E de Fluxo**:
   - Criar `tests/e2e/flows/platform-administration-work.spec.ts` cobrindo criação e validação de papéis/permissões, hierarquia de subtarefas e regras de bloqueio de checklist.
3. **Atualização Normativa da SPEC**:
   - Atualizar `SPEC/2026-10-05-platform-administration-work-improvements.md` para `Status: implemented`.
4. **Commit Atômico**:
   - Registrar commit com mensagem no padrão e trailers de rastreabilidade.
