# Painel de Análise Operacional e KPIs

**Data:** 2026-11-29  
**Status:** `implemented`  
**SPEC Gate:** `UPDATE_SPEC`  
**Plugin:** `plugins/analytics/analytics-dashboard`  
**Package:** `@eops/plugin-analytics-dashboard`  
**Rotas web:** `/analytics-dashboard`  
**Rotas API:** `/api/analytics-dashboard`  

## 1. Contexto e Motivação

A Election Ops Platform gerencia diversas áreas operacionais críticas (incidentes, logística de urnas, equipes de campo, vistorias de acessibilidade, contingência e auditoria de integridade). Os tomadores de decisão no Centro Integrado de Comando e Controle (CICC) necessitam de um painel analítico centralizado de indicadores-chave de desempenho (KPIs), widgets operacionais customizáveis e capacidade de exportação estruturada de relatórios consolidados em formatos abertos (JSON, CSV).

Esta especificação define o plugin `analytics-dashboard`, complementando a inteligência analítica com agregação de métricas em tempo real, monitoramento de metas operacionais e persistência de widgets de dashboard.

## 2. Escopo e Fronteiras

### 2.1 Escopo
- Cadastro, consulta e cálculo de **KPIs Operacionais** com metas (targets), valores apurados em tempo real, status (`ON_TRACK`, `AT_RISK`, `CRITICAL`) e agregação por categoria (`OPERATIONS`, `LOGISTICS`, `AUDIT`, `INCIDENTS`, `WORKFORCE`);
- Gestão de **Widgets de Dashboard** customizáveis (título, tipo de gráfico, dimensão, métrica e ordem de exibição);
- Agregação e séries históricas de indicadores em tempo real para consumo por gráficos interativos;
- **Exportação de Relatórios Operacionais** (`ReportExport`) com status do processamento, filtros aplicados e payload de dados;
- Emissão de eventos no Event Bus (`analytics.kpi_calculated`, `analytics.report_exported`).

### 2.2 Fronteiras
- Não duplica as consultas detalhadas dos plugins de domínio, mas agrega métricas consolidadas via serviços e banco;
- As rotas e views de BI do plugin `reports` permanecem operando para relatórios tabulares, enquanto `analytics-dashboard` concentra os KPIs de alto nível e painéis executivos.

## 3. Modelo Operacional e Estados

### 3.1 Status de KPI
```text
ON_TRACK (< 80% do limiar de risco)
AT_RISK (80% a 99% do limiar de risco)
CRITICAL (>= 100% do limiar ou violação de SLA)
```

### 3.2 Tipos de Widget
- `COUNTER`: Contador numérico com variação percentual;
- `BAR_CHART`: Gráfico de barras comparativo de categorias;
- `LINE_CHART`: Série temporal de evolução de métricas;
- `GAUGE`: Indicador radial de atingimento de meta.

## 4. Persistência

Entidades:
- `OperationalKpi`: métrica-chave com identificador único, categoria, valor atual, meta (target), unidade de medida e status;
- `DashboardWidget`: configuração de widget analítico com ordem, tamanho e parâmetros de visualização;
- `ReportExportLog`: histórico de exportações de dados geradas, formato (`CSV`, `JSON`) e filtros utilizados.

## 5. Endpoints da API

```http
GET    /api/analytics-dashboard/overview
GET    /api/analytics-dashboard/kpis
POST   /api/analytics-dashboard/kpis
GET    /api/analytics-dashboard/kpis/:id
PATCH  /api/analytics-dashboard/kpis/:id
GET    /api/analytics-dashboard/widgets
POST   /api/analytics-dashboard/widgets
PATCH  /api/analytics-dashboard/widgets/:id
DELETE /api/analytics-dashboard/widgets/:id
POST   /api/analytics-dashboard/exports
GET    /api/analytics-dashboard/exports
```

## 6. Interface do Usuário

Rotas do cliente:
- `/analytics-dashboard`: cockpit analítico interativo com grid de KPIs, gráficos de barras e séries de tempo;
- `/analytics-dashboard/kpis`: gerenciamento e listagem detalhada de indicadores e metas operacionais;
- `/analytics-dashboard/exports`: central de exportação de dados em CSV e JSON com download direto.

## 7. Critérios de Aceite

1. Usuário com permissão `analytics.read` visualiza métricas em tempo real, gráficos e widgets;
2. Usuário com permissão `analytics.manage` cadastra e atualiza metas de KPIs e widgets;
3. Cálculo de status do KPI atribui corretamente `ON_TRACK`, `AT_RISK` ou `CRITICAL` baseado no desvio em relação à meta;
4. Exportação gera arquivo estruturado em CSV ou JSON conforme parâmetros informados;
5. Permissões RBAC (`analytics.read`, `analytics.manage`, `analytics.export`) respeitadas em todos os endpoints;
6. Testes unitários cobrem serviços e regras de cálculo; suite de testes verifica isolamento e integridade.
