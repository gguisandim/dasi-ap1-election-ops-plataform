# Entrega da gestão de mesários

- Objetivo: entregar cadastro, convocação, treinamento, composição, presença e documentos acadêmicos.
- SPEC Gate: `UPDATE_SPEC`. SPEC de mesários revisada em `8b03fe7`.
- Backend: plugin, Prisma e migração, catálogo RBAC, integração de inbox e composição API.
- Frontend: telas e serviços do plugin, rotas e registro no shell.
- Testes: regras junto ao código e cenários E2E em `tests/e2e/flows/`.
- Aceite: vínculo eleitoral coerente, exclusividade de vaga, decisão formal, presença por turno com quórum, reserva e documentos rastreáveis.
- Validação: fronteiras, tipos, lint, unitários, build, Prisma e E2E com banco descartável.
- Go/no-go: ausência de validação funcional relevante impede declarar implementação concluída. Dados pessoais devem permanecer restritos.
- Modelos por fase: Codex (GPT-5.2) na concepção inicial e implementação; Gemini Flash na auditoria, correção de tipagem/sync CJS e validação de testes E2E.
- Resultado: concluído com validações aprovadas e testes E2E aprovados em ambiente PostgreSQL.
