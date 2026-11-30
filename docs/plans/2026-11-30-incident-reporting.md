# Plano de execução — alertas de incidentes

## Objetivo

Adicionar alertas persistentes e políticas configuráveis ao plugin existente
`incidents`, conforme `SPEC/2026-11-29-incident-reporting.md`.

## SPEC Gate

`UPDATE_SPEC`: a SPEC era proposta e descrevia um plugin já existente sem
delimitar as novas entidades. A atualização antecede qualquer código.

## Fases

1. Adicionar schema, migração, permissões e eventos públicos.
2. Implementar serviço, DTOs e controller no plugin `incidents`.
3. Mostrar contagem de alertas no dashboard existente, sem nova central.
4. Criar testes e executar validações compatíveis.

## Aceite e riscos

- alertas são idempotentes por incidente e política;
- somente operadores autorizados administram política ou reconhecem alertas;
- a varredura exige agendamento externo;
- falhas de migração, fronteiras ou testes impedem o commit de implementação.
