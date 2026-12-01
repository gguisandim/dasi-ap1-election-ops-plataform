import type { PlatformPlugin } from "@eops/plugin-sdk";
import { urnaIntegrityManifest } from "./manifest";
import {
  UrnaIntegrityDashboardPage,
  UrnaIntegritySessionsPage,
} from "./client/pages";
import { UrnaIntegrityCockpitPage } from "./client/cockpit";
import { CreateUrnaSessionPage } from "./client/new-session";
import { UrnaSealingDigestsPage } from "./client/digests";

export const urnaIntegrityPlugin: PlatformPlugin = {
  manifest: urnaIntegrityManifest,
  routes: [
    {
      path: "/urna-integrity",
      Component: UrnaIntegrityDashboardPage,
    },
    {
      path: "/urna-integrity/sessions",
      Component: UrnaIntegritySessionsPage,
    },
    {
      path: "/urna-integrity/sessions/new",
      Component: CreateUrnaSessionPage,
    },
    {
      path: "/urna-integrity/sessions/:id",
      Component: UrnaIntegrityCockpitPage,
    },
    {
      path: "/urna-integrity/digests",
      Component: UrnaSealingDigestsPage,
    },
  ],
};

export default urnaIntegrityPlugin;
export * from "./types";
export * from "./manifest";
