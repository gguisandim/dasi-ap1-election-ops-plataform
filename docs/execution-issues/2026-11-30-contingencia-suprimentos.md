# Execution issues — contingência, suprimentos e urnas de reserva

## ISSUE-001 — Alterações da sessão interrompida em outro worktree

- Categoria: `REPO_DIVERGENCE`.
- Preflight: `BLOCKS_CURRENT_TASK` até localizar o trabalho parcial.
- Evidência: `develop` estava limpo em `d76b80b`. A SPEC aprovada estava em `5385881`, na branch `spec/pending-features`, e o código pendente estava no worktree do OpenCode registrado por `git worktree list`.
- Resolução: a SPEC foi incorporada em `3279917`. As alterações de contingência foram recuperadas seletivamente, preservando a origem e os commits de outros domínios.
- Estado: `resolved`.

## ISSUE-002 — Modelos de referência indisponíveis no Codex

- Categoria: `TOOL_LIMITATION`.
- Preflight: `RELATED_NON_BLOCKING`.
- Evidência: os agentes com o histórico da tarefa herdam o modelo da sessão. O despacho não disponibiliza os modelos de referência do OpenCode nem a seleção da variante Astra low com o histórico completo.
- Contorno: orquestração, implementação e testes tiveram responsáveis distintos. O identificador disponível para todos foi `codex/gpt-6`.
- Estado: `open` neste ambiente. Reavaliar em despacho com acesso aos modelos de referência.
