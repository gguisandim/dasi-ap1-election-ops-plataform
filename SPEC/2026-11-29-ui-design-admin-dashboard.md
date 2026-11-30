---
Title: Redesign da UI do Dashboard Administrativo
Domain: ui/admin-dashboard
Status: proposed
SPEC Gate: NEW_SPEC
---

# Visão Geral
Esta SPEC descreve a reformulação visual e de interação do dashboard administrativo da plataforma, focando em:
- Layout responsivo em grid flexível;
- Tema escuro/claro com toggle;
- Componentes reutilizáveis de cards, tabelas e gráficos usando a biblioteca de UI existente (`@eops/ui`);
- Acessibilidade (WCAG 2.1 AA) e suporte a navegação por teclado;
- Integração com o plugin `admin-ui` sem alterar lógica de backend.

## Requisitos de Alto Impacto
- Novo CSS module `admin-dashboard.module.css` com variáveis de cor e breakpoints;
- Refatorar componentes React existentes (`AdminDashboard.tsx`, `StatsCard.tsx`, `UserTable.tsx`) para usar o novo tema;
- Implementar toggle de tema armazenado em `localStorage`;
- Atualizar testes de snapshot visual e e2e para cobrir o novo layout;
- Documentar guidelines de design no `README.md` do plugin.

## Critérios de Aceitação
- [ ] Layout adapta-se a telas ≥768 px e ≤480 px;
- [ ] Tema escuro pode ser ativado/desativado e persiste entre sessões;
- [ ] Todos os componentes mantêm funcionalidade original (filtragem, paginação, actions);
- [ ] Cobertura de testes ≥80% incluindo testes de acessibilidade (axe);
- [ ] Guia de design atualizado.
