# Plano de entrega — auditoria de integridade das urnas

SPEC Gate: `UPDATE_SPEC`; SPEC aprovada no commit `50d2ab0`.

1. Criar modelos, migration, permissões e eventos do domínio.
2. Implementar plugin isolado com estados, hash SHA-512, lotes, votos,
   reconciliação, findings e conclusão assinada.
3. Registrar plugin no backend, shell e criar cockpit operacional responsivo.
4. Cobrir regras, RBAC e ciclo E2E; aplicar migration e validar fronteiras.
5. Atualizar SPEC, documentação e métrica LOC após validações.

Critérios: urna ativa única por serial; hash só aceita SHA-512; divergência cria
finding e bloqueia conclusão sem justificativa; assinaturas distintas; nenhum
segredo de assinatura persistido.
