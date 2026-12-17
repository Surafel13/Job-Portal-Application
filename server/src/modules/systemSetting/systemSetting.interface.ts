import type { Types } from "mongoose";

export interface PublicSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  workerRegistrationOpen: boolean;
  employerRegistrationOpen: boolean;
  aiFeaturesEnabled: boolean;
}

export interface ISystemSettings extends PublicSettings {
  _id?: Types.ObjectId;
  key: string;
  updatedBy?: Types.ObjectId;
  updatedAt?: Date;
  createdAt?: Date;
}
