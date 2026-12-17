import { request } from "../lib/api";
import type { SystemSettings } from "../types/superAdmin";

export const settingsService = {
  publicSettings: () => request<SystemSettings>("get", "/settings/public"),
};
