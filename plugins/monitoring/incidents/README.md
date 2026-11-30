# Central de Incidentes

Além do registro, triagem e atendimento de incidentes, o plugin mantém
políticas de escalonamento por severidade e alertas persistentes. Operadores
com `incidents.update` podem configurar políticas, executar `POST
/incidents/alerts/scan` pelo agendador do ambiente e reconhecer alertas.

A varredura só cria um alerta para cada par incidente/política e escala o
incidente até o nível configurado quando necessário. O dashboard mostra a
contagem real de alertas abertos.
