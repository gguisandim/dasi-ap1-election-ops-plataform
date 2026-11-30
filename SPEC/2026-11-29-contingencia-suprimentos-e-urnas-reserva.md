# Gestão de Contingência, Suprimentos Críticos e Urnas de Reserva

**Data:** 2026-11-29  
**Status:** proposed  
**SPEC Gate:** `NEW_SPEC`  
**Plugin:** `plugins/operations/contingency-supplies`  
**Package:** `@eops/plugin-contingency-supplies`  
**Rotas web:** `/contingency-supplies`  
**Rotas API:** `/api/contingency-supplies`  

## 1. Contexto

Durante o domingo de eleição, falhas de hardware, pane elétrica, quebra de lacres ou esgotamento de bobinas de papel exigem substituição imediata para evitar interrupção da votação. O procedimento normativo de contingência envolve o acionamento de Urnas Eletrônicas de Contingência (UE Reserva), transferência de dados da Memória de Resultado (MR) da urna avariada para a urna nova e reposição de suprimentos críticos com rastreabilidade de números de lacre e termo circunstanciado.

## 2. Escopo

- Gestão do pool de urnas de reserva por polo de apoio e zona eleitoral;
- Fluxo de acionamento de contingência: chamado da seção → triagem técnica → despacho da UE reserva → carga de dados de seção → emissão de ata de substituição;
- Rastreamento de suprimentos críticos (bobinas de votação, cabos de força, baterias externas automotivas, lacres numerados de segurança);
- Registro de transferência de memória (MR da titular para reserva);
- Indicadores em tempo real: tempo médio de substituição (MTTR), seções com votação interrompida e saldo de reservas por polo.

## 3. Entidades de Persistência

- `ContingencyCall`: chamado de emergência associado à seção eleitoral, tipo de falha e severidade;
- `ReserveUrnaAllocation`: vínculo da urna reserva à seção titular avariada;
- `CriticalSupplyStock`: estoque e reposição de bobinas e lacres numerados;
- `ContingencyAct`: termo oficial de ocorrência com assinaturas dos fiscais de partido e presidente de seção.

## 4. Endpoints Principais

```http
GET    /api/contingency-supplies/dashboard
GET    /api/contingency-supplies/calls
POST   /api/contingency-supplies/calls
PATCH  /api/contingency-supplies/calls/:id
POST   /api/contingency-supplies/calls/:id/dispatch
POST   /api/contingency-supplies/calls/:id/swap-urna
GET    /api/contingency-supplies/supplies
POST   /api/contingency-supplies/supplies/replenish
```

## 5. Critérios de Aceite

1. Chamado de contingência registra seção, tipo de defeito e gera solicitação com SLA.
2. Alocação de urna reserva bloqueia uso simultâneo da mesma urna de contingência.
3. Troca de urna exige registro do número da urna anterior e da substituta e número do lacre rompido e novo.
4. Conclusão da contingência registra restabelecimento da votação e tempo total de interrupção.
