import type { PlatformPlugin } from "@eops/plugin-sdk";
import { manifest } from "./manifest";
import { NewUrnaIntegrityPage, UrnaIntegrityDetailPage, UrnaIntegrityPage } from "./client/UrnaIntegrityPage";
export const urnaIntegrityPlugin:PlatformPlugin={manifest,View:UrnaIntegrityPage,routes:[{path:"/urna-integrity",Component:UrnaIntegrityPage},{path:"/urna-integrity/sessions/new",Component:NewUrnaIntegrityPage},{path:"/urna-integrity/sessions/:id",Component:UrnaIntegrityDetailPage}]};
