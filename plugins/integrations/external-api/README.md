# Integração nacional

Configure `EXTERNAL_ELECTION_API_BASE_URL` com URL HTTPS e, opcionalmente,
`EXTERNAL_ELECTION_API_TOKEN`. A sincronização usa os caminhos `elections`,
`results` e `statistics`; sem configuração, registra execução segura como
`SKIPPED`. O intervalo do worker é configurado por
`EXTERNAL_API_SYNC_INTERVAL_MS` e nunca pode ser inferior a um minuto.

O teste de carga local processa 10.000 registros simulados sem rede real:

```powershell
npx vitest run plugins/integrations/external-api/src/server/external-api.service.test.ts
```
