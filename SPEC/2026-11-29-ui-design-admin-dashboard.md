---
Title: Modernização institucional do shell, da visão geral e da administração
Domain: ui/admin-dashboard
Status: approved
SPEC Gate: UPDATE_SPEC
---

# Modernização institucional do frontend

## 1. Objetivo

Dar à área autenticada da Election Ops Platform uma identidade visual institucional coerente, com navegação previsível, hierarquia tipográfica clara e informação operacional fácil de localizar. A visão geral continua sendo o painel operacional compartilhado pelos perfis autorizados, inclusive administradores. Usuários, perfis e permissões continuam nas telas administrativas do plugin `access-control`.

Esta revisão substitui a proposta de reestilizar um plugin `admin-ui`, que não existe no registro da aplicação. Mantém o tema claro opcional e define o escopo a partir das rotas e dos componentes reais. Complementa o [contrato do shell operacional](2026-10-03-operational-shell-ui.md) e preserva o [contrato funcional de administração](2026-10-05-platform-administration-work-improvements.md).

## 2. Referências e identidade

- Adotar hierarquia tipográfica, espaçamento, densidade de listas e affordances consistentes de componentes a partir do [Padrão Digital de Governo 3.7](https://www.gov.br/ds).
- Adotar agrupamento previsível da navegação, rótulos diretos e um atalho para o conteúdo principal a partir do [portal do TSE](https://www.tse.jus.br/) e de sua [página de acessibilidade](https://www.tse.jus.br/acessibilidades-tse/).
- Usar a marca da Election Ops Platform e o tema azul-marinho escuro previsto no [guia visual do projeto](../docs/UI-DESIGN-GUIDE.md). O produto continua identificado como plataforma acadêmica. A inspiração se limita aos princípios de interface. Brasões, logotipos, assinaturas, imagens proprietárias e a composição reconhecível dos portais oficiais ficam fora do produto.

## 3. Escopo e requisitos

### Shell autenticado e tema

- Padronizar cabeçalho, área de navegação, conteúdo e superfícies compartilhadas com tokens semânticos para fundo, texto, borda, interação, foco e estados. Reservar cores fortes para seleção, interação e severidade.
- Manter sidebar gerada pelo `pluginRegistry.ts`, com categorias e grupos existentes, filtro pelas permissões do manifest, grupo da rota ativa aberto e link atual identificável visual e semanticamente. O cabeçalho mantém contexto da rota, notificações e sessão. A fila offline permanece operável.
- Adicionar um controle funcional e acessível de tema no shell. O tema escuro é o padrão sem preferência válida. O tema claro escolhido pela pessoa usuária persiste em `localStorage` após recarregar a página e reabrir o navegador. Se o armazenamento estiver indisponível, a alternância funciona na sessão atual. O navegador recebe o `color-scheme` correspondente nas superfícies tematizadas.
- O tema cobre shell, visão geral, superfícies administrativas deste escopo e primitives compartilhadas usadas nessas áreas. Telas internas de outros plugins continuam com seus estilos próprios. Se uma tela legada precisar da paleta escura para manter contraste, limitar o fallback ao seu conteúdo, mantendo o shell no tema escolhido.
- Em telas estreitas, o menu recolhível deve abrir, permitir navegação por teclado, fechar com Escape e devolver o foco ao acionador no fechamento sem navegação. Com o menu fechado, seus controles ficam fora da ordem de tabulação. Se o menu agir como modal, manter o foco no menu enquanto estiver aberto.
- Usar apenas controles com efeito implementado. Busca global, serviços públicos, login governamental e links institucionais de exemplo ficam fora do escopo.

### Visão geral operacional (`/`)

- Dar prioridade ao contexto do pleito e aos indicadores existentes, com até quatro KPIs. Nome, ano e turno vêm do pleito quando disponíveis. Usar “Eleições 2026” como fallback textual já estabelecido.
- O resumo geográfico mantém a maior área entre os painéis em desktop, seguido pelo painel único “Atenção agora”. Em telas estreitas, manter ordem de leitura coerente ao empilhar as regiões. Preservar filtros reais de prioridade, caminhos autorizados para as telas de origem, legenda e acesso ao mapa completo em `/map` quando permitido. A distribuição dos locais deve ter resumo textual legível, sem depender dos marcadores ou de suas cores.
- Apresentar sinalização crítica, listas e síntese sem duplicação visual de dados ou links que apenas repetem a navegação. Manter estados de carregamento, vazio, erro e disponibilidade parcial, com tentativa novamente quando suportada. Valores reais iguais a zero e valores indisponíveis devem ter representações distintas.
- Usar fontes já consumidas pelo dashboard por APIs públicas, contratos compartilhados e manifests registrados. Novos KPIs, séries, tendências, dados simulados para preencher o layout e novas famílias de gráficos ficam fora do escopo.

### Administração de usuários e acessos

- Aplicar a mesma hierarquia visual em `/users`, `/roles` e `/roles/matrix`. Manter navegação interna contextual, títulos, estados de carregamento/erro/vazio, listas, formulários e ações existentes de acordo com as permissões atuais.
- Preservar links para `/users/:id` e `/roles/:id`, leitura e operação das telas de detalhe nos dois temas e todos os controles atuais de usuário, perfil e permissões efetivas. Nestas telas, limitar ajustes a compatibilidade visual e de tema.
- Manter tabelas como tabelas, com cabeçalhos associados. A matriz deve expor o significado de cada célula como permissão concedida ou não concedida para tecnologia assistiva. Quando precisar de rolagem em duas dimensões, confinar a rolagem à região identificada da tabela ou matriz e permitir acioná-la pelo teclado.
- Preservar validação e submissão dos formulários, ações destrutivas com hierarquia secundária e guardas de rota e ação atuais. Filtros, ordenação ou paginação novos ficam fora desta revisão.

### Fronteiras

- `apps/web` é dono do shell, da preferência de tema e da apresentação da home. `packages/ui` é dono das primitives transversais. Seus tipos públicos e comportamento devem continuar compatíveis com consumidores existentes.
- `plugins/system/access-control/src/client` é dono das superfícies administrativas. Estilos locais permanecem em CSS Modules. Código do shell usa entrypoints públicos e não importa componentes ou serviços internos de plugins. O registro continua no ponto de composição existente.
- Preservar rotas, autenticação, permissões e validações de autorização no backend, contratos públicos, persistência, Event Bus e regras de negócio. A mudança grava no armazenamento local apenas a preferência visual. A implementação usa as dependências existentes.

## 4. Acessibilidade e responsividade

Aplicar [WCAG 2.1 nível AA](https://www.w3.org/TR/WCAG21/) às superfícies alteradas nos dois temas. Usar regiões semânticas e títulos hierárquicos, link “Ir para o conteúdo” visível ao focar, nomes acessíveis para controles iconográficos, associação de rótulos a campos e foco visível sem obstrução pelo cabeçalho ou overlays. Accordions expõem `aria-expanded`, e a rota atual é comunicada ao leitor de tela. Foco, seleção, estado e severidade precisam de indicação além de cor. Estados dinâmicos relevantes devem poder ser anunciados sem interromper a navegação rotineira.

Validar contraste de pelo menos 4,5:1 para texto comum, 3:1 para texto grande e 3:1 para contornos, ícones ou estados necessários para identificar controles, conforme os critérios aplicáveis. Respeitar a preferência de movimento reduzido. Em 320, 480, 768, 1024 e 1440 px CSS, testar largura, legibilidade e alcance das ações. Validar ampliação do texto a 200% e reflow a 320 px CSS, com rolagem horizontal localizada nos conteúdos cuja natureza exige duas dimensões, como a matriz.

## 5. Critérios de aceite

- [ ] A interface apresenta marca própria e hierarquia coerente no cabeçalho, navegação, home e superfícies administrativas. Há apenas controles implementados e o menu não é duplicado no dashboard.
- [ ] A sidebar mantém categorias, grupos, links e guardas existentes. A categoria ativa permanece aberta e o link ativo é distinguível. Notificações, sessão, saída e fila offline continuam disponíveis no fluxo habitual.
- [ ] Sem preferência válida, o shell renderiza no tema escuro. O controle alterna para claro, mantém a escolha após recarregar e reabrir no mesmo navegador e permite voltar ao escuro. A indisponibilidade do armazenamento não impede a navegação nem a troca na sessão.
- [ ] A home exibe até quatro KPIs, resumo geográfico dominante no desktop, um painel “Atenção agora” com filtros funcionais e até três painéis inferiores compactos. Dados, erros parciais, vazio e ações respeitam a disponibilidade real e as permissões vigentes.
- [ ] Um perfil autorizado abre usuários, perfis, matriz e detalhes e utiliza os controles existentes. Um perfil sem as permissões exigidas mantém as restrições de navegação, acesso direto e ação, inclusive no backend.
- [ ] Nos tamanhos definidos, shell, home e administração oferecem leitura e ações completas sem estouro horizontal da página. A matriz preserva seus cabeçalhos, significado das células e área de rolagem acessível.
- [ ] A inspeção em ambos os temas confirma contraste, foco, atalhos de navegação, ordem de tabulação, nomes acessíveis e tratamento de erro e vazio. O menu móvel fecha por teclado e devolve o foco quando aplicável.
- [ ] As verificações automatizadas, a matriz de tamanhos e a inspeção visual têm resultados registrados. O handoff explicita qualquer validação pendente.

## 6. Testes e evidência

| Camada | Cobertura |
| --- | --- |
| Unitária | Se a implementação introduzir lógica isolada para resolução da preferência de tema em `@eops/ui`, cobrir escolha válida, ausência, valor inválido e armazenamento indisponível em `*.test.ts` junto ao código. A interação do shell é exercitada no navegador. |
| Integração | Reutilizar as suítes de `access-control` com `npm test` para regressão de guards e serviços. Sem novos contratos, migrations ou testes de servidor exigidos para esta revisão visual. |
| E2E | Usar a árvore Playwright existente em `tests/e2e/`. Cobrir tema e persistência, navegação responsiva por teclado, filtros/estados da home e acesso às telas administrativas nos perfis com e sem permissão. Reutilizar a matriz RBAC e o fluxo administrativo existentes. |
| Visual e acessibilidade | Registrar evidências do shell/home e administração em desktop e mobile nos dois temas. Complementar as asserções de semântica, foco e reflow no Playwright com inspeção manual de teclado, contraste e tecnologia assistiva. Se houver scanner axe disponível no ambiente autorizado, registrar o resultado complementar. |

Executar `npm run spec:check -- <base>..HEAD`, `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e os cenários pertinentes com `npm run e2e`. E2E depende de navegador compatível, API/web e banco de teste configurado com dados e perfis de demonstração. Se a infraestrutura impedir alguma verificação, registrar o comando, a causa e os cenários sem evidência.
