# Central de Incidentes

Além do registro, triagem e atendimento de incidentes, o plugin mantém
políticas de escalonamento por severidade e alertas persistentes. Operadores
com `incidents.update` podem configurar políticas, executar `POST
/incidents/alerts/scan` pelo agendador do ambiente e reconhecer alertas.

A varredura só cria um alerta para cada par incidente/política e escala o
incidente até o nível configurado quando necessário. O dashboard mostra a
contagem real de alertas abertos.

## Tickets de resposta

Tickets vinculam a triagem, o responsável, o escalonamento e o fechamento a
um incidente. Estão disponíveis em `/incidents/tickets`, com rotas de criação
e detalhe. Cada criação, atualização ou fechamento gera registros de entrega
para Event Bus, Slack e e-mail; canais sem configuração continuam pendentes,
sem descartar a mensagem. Configure, quando aplicável,
`INCIDENT_TICKETS_SLACK_WEBHOOK_URL`, `RESEND_API_KEY`,
`INCIDENT_TICKETS_EMAIL_FROM` e `INCIDENT_TICKETS_EMAIL_TO` no ambiente.
