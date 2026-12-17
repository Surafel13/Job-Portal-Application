import { Types } from "mongoose";
import logger from "../../utils/logger.js";
import SystemSettingModel from "./systemSetting.model.js";
import type { ISystemSettings, PublicSettings } from "./systemSetting.interface.js";

export const DEFAULT_SETTINGS: PublicSettings = {
  platformName: "JobVerse",
  supportEmail: "",
  maintenanceMode: false,
  maintenanceMessage:
    "JobVerse is undergoing scheduled maintenance. Please check back soon.",
  workerRegistrationOpen: true,
  employerRegistrationOpen: true,
  aiFeaturesEnabled: true,
};

const CACHE_MS = 10_000;
let cache: { value: PublicSettings; expiresAt: number } | null = null;

const toPublic = (doc: Partial<PublicSettings> | null): PublicSettings => ({
  platformName: doc?.platformName ?? DEFAULT_SETTINGS.platformName,
  supportEmail: doc?.supportEmail ?? DEFAULT_SETTINGS.supportEmail,
  maintenanceMode: doc?.maintenanceMode ?? DEFAULT_SETTINGS.maintenanceMode,
  maintenanceMessage: doc?.maintenanceMessage ?? DEFAULT_SETTINGS.maintenanceMessage,
  workerRegistrationOpen:
    doc?.workerRegistrationOpen ?? DEFAULT_SETTINGS.workerRegistrationOpen,
  employerRegistrationOpen:
    doc?.employerRegistrationOpen ?? DEFAULT_SETTINGS.employerRegistrationOpen,
  aiFeaturesEnabled: doc?.aiFeaturesEnabled ?? DEFAULT_SETTINGS.aiFeaturesEnabled,
});

/** Cached for a few seconds; falls back to defaults if the database is unreachable. */
export const getSettings = async (fresh = false): Promise<PublicSettings> => {
  if (!fresh && cache && cache.expiresAt > Date.now()) return cache.value;

  try {
    const doc = await SystemSettingModel.findOne({ key: "global" })
      .lean<ISystemSettings>()
      .exec();
    const value = toPublic(doc);
    cache = { value, expiresAt: Date.now() + CACHE_MS };
    return value;
  } catch (error) {
    logger.error(
      `Failed to load system settings: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return cache?.value ?? DEFAULT_SETTINGS;
  }
};

export const getSettingsForAdmin = async () => {
  const doc = await SystemSettingModel.findOne({ key: "global" })
    .populate("updatedBy", "fullName")
    .lean<
      Omit<ISystemSettings, "updatedBy"> & {
        updatedBy?: { fullName?: string } | null;
      }
    >()
    .exec();

  return {
    ...toPublic(doc),
    updatedAt: doc?.updatedAt ?? null,
    updatedByName: doc?.updatedBy?.fullName ?? null,
  };
};

export const updateSettings = async (
  patch: Partial<PublicSettings>,
  actorId: string,
): Promise<PublicSettings> => {
  await SystemSettingModel.findOneAndUpdate(
    { key: "global" },
    {
      $set: { ...patch, updatedBy: new Types.ObjectId(actorId) },
      $setOnInsert: { key: "global" },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  ).exec();

  cache = null;
  return getSettings(true);
};
