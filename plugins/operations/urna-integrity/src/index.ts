import type { PluginClient } from "@eops/plugin-sdk";
import { urnaIntegrityManifest } from "./manifest";
import {
  UrnaIntegrityDashboardPage,
  UrnaIntegritySessionsPage,
} from "./client/pages";
import { UrnaIntegrityCockpitPage } from "./client/cockpit";
import { CreateUrnaSessionPage } from "./client/new-session";
import { UrnaSealingDigestsPage } from "./client/digests";

export const urnaIntegrityPlugin: PluginClient = {
  manifest: urnaIntegrityManifest,
  routes: [
    {
      path: "/urna-integrity",
      component: UrnaIntegrityDashboardPage,
    },
    {
      path: "/urna-integrity/sessions",
      component: UrnaIntegritySessionsPage,
    },
    {
      path: "/urna-integrity/sessions/new",
      component: CreateUrnaSessionPage,
    },
    {
      path: "/urna-integrity/sessions/:id",
      component: UrnaIntegrityCockpitPage,
    },
    {
      path: "/urna-integrity/digests",
      component: UrnaSealingDigestsPage,
    },
  ],
};

export default urnaIntegrityPlugin;
export * from "./types";
export * from "./manifest";
