import { Schema, model } from "mongoose";
import type { ISystemSettings } from "./systemSetting.interface.js";

const systemSettingSchema = new Schema<ISystemSettings>(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    platformName: { type: String, trim: true, minlength: 2, maxlength: 60, default: "JobVerse" },
    supportEmail: { type: String, trim: true, lowercase: true, maxlength: 150, default: "" },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "JobVerse is undergoing scheduled maintenance. Please check back soon.",
    },
    workerRegistrationOpen: { type: Boolean, default: true },
    employerRegistrationOpen: { type: Boolean, default: true },
    aiFeaturesEnabled: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);

export const SystemSettingModel = model<ISystemSettings>("SystemSetting", systemSettingSchema);

export default SystemSettingModel;
