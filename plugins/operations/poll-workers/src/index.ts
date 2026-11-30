import type { PlatformPlugin } from "@eops/plugin-sdk";
import { CompositionPage } from "./client/composition";
import { ReportPage } from "./client/report";
import { SummonsPage } from "./client/summons";
import { TrainingsPage } from "./client/trainings";
import { WorkersPage } from "./client/workers";
import { manifest } from "./manifest";

const base = manifest.route;

export const pollWorkersPlugin: PlatformPlugin = {
  manifest,
  View: WorkersPage,
  routes: [
    { path: base, Component: WorkersPage },
    { path: `${base}/summons`, Component: SummonsPage },
    { path: `${base}/trainings`, Component: TrainingsPage },
    { path: `${base}/composition`, Component: CompositionPage },
    { path: `${base}/report`, Component: ReportPage },
  ],
};
