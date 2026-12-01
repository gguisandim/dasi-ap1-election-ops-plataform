# Plano de execução — Data Warehouse e Análises Operacionais

## Objetivo

Entregar o plugin `data-warehouse` definido em
`SPEC/2026-11-29-data-warehouse-analytics.md`, sem duplicar o plugin
`reports` e sem alterar a semântica dos domínios transacionais.

## SPEC Gate

`UPDATE_SPEC`: a SPEC existente estava `proposed` e não definia contrato,
segurança, limites de integração nem verificações. A SPEC atualizada será
commitada antes de qualquer código de produto.

## Fases

1. Persistência: schema Prisma, migração e permissões. Modelo designado:
   `openai/gpt-6.2-sol` (limitação: a sessão não permite fixar o modelo de
   referência definido pelo repositório).
2. Plugin: package, manifest, módulo NestJS, ETL, DTOs, consultas e exports.
   Mesmo modelo.
3. Composição: entrypoint público e registro no `AppModule`. Mesmo modelo.
4. Testes e documentação: testes junto ao plugin, README e validações. Mesmo
   modelo.

## Critérios e validações

- migração reproduz o modelo de estrela e chaves de idempotência;
- filtros e exportações respeitam RBAC;
- lote de 100.000 itens é particionado, sem carregar duplicados;
- executar `spec:check`, fronteiras, typecheck, lint, testes e build.

## Riscos e go/no-go

- Metabase é infraestrutura externa: apenas configuração documentada;
- fontes transacionais não incluem apuração partidária: a entrada normalizada
  de resultados mantém o warehouse sem inventar integração externa;
- nenhum dado de eleitor deve ser incluído;
- falha de migração, fronteiras ou testes críticos interrompe o commit de
  implementação.
