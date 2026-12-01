import type { PlatformPlugin } from "@eops/plugin-sdk";
import { manifest } from "./manifest";
import { ExternalApiDetailPage, ExternalApiPage } from "./client/ExternalApiPage";
export const externalApiPlugin:PlatformPlugin={manifest,View:ExternalApiPage,routes:[{path:"/external-api",Component:ExternalApiPage},{path:"/external-api/records/:id",Component:ExternalApiDetailPage},{path:"/external-api/sync-logs/:id",Component:ExternalApiDetailPage}]};
