import type { PlatformPlugin } from "@eops/plugin-sdk";
import {
  CallsPage,
  DashboardPage,
  NewCallPage,
  ReservesPage,
} from "./client/pages";
import { CallPage } from "./client/call";
import { SuppliesPage } from "./client/supplies";
import { manifest } from "./manifest";

const base = manifest.route;

export const contingencySuppliesPlugin: PlatformPlugin = {
  manifest,
  View: DashboardPage,
  routes: [
    { path: base, Component: DashboardPage },
    { path: `${base}/calls`, Component: CallsPage },
    { path: `${base}/calls/new`, Component: NewCallPage },
    { path: `${base}/calls/:id`, Component: CallPage },
    { path: `${base}/supplies`, Component: SuppliesPage },
    { path: `${base}/reserves`, Component: ReservesPage },
  ],
};
