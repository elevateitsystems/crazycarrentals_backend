import type { SiteSettings } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import type { UpdateSettingsInput } from "../validators/settings.validator.js";

const SETTINGS_ID = "default";

// The first read creates the row. The airport transfer starts from the
// AIRPORT_TRANSFER_* env values so an existing deployment keeps its price.
export const getSettings = async (): Promise<SiteSettings> =>
  prisma.siteSettings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: {
      id: SETTINGS_ID,
      airportTransferName: env.AIRPORT_TRANSFER_NAME,
      airportTransferPrice: env.AIRPORT_TRANSFER_PRICE,
    },
  });

export const updateSettings = async (input: UpdateSettingsInput) => {
  const current = await getSettings();
  const start = input.airportTransferStartTime ?? current.airportTransferStartTime;
  const end = input.airportTransferEndTime ?? current.airportTransferEndTime;
  if (start >= end) {
    throw new AppError(400, "Airport transfer start time must be before the end time");
  }

  return prisma.siteSettings.update({
    where: { id: SETTINGS_ID },
    data: input,
  });
};

export const presentAirportTransfer = (settings: SiteSettings) => ({
  enabled: settings.airportTransferEnabled,
  name: settings.airportTransferName,
  price: settings.airportTransferPrice,
  type: "FLAT_FEE" as const,
  description: settings.airportTransferDescription,
  availableFrom: settings.airportTransferStartTime,
  availableUntil: settings.airportTransferEndTime,
});

export const presentCancellationPolicy = (settings: SiteSettings) => ({
  freeCancellationHours: settings.freeCancellationHours,
  policy:
    settings.cancellationPolicy ||
    `Free cancellation up to ${settings.freeCancellationHours} hours before pickup.`,
});

export const presentTerms = (settings: SiteSettings) => ({
  acknowledgement: settings.termsAcknowledgement,
  content: settings.termsAndConditions,
  updatedAt: settings.updatedAt,
});

export const getPublicSettings = async () => {
  const settings = await getSettings();
  return {
    airportTransfer: presentAirportTransfer(settings),
    cancellation: presentCancellationPolicy(settings),
    terms: presentTerms(settings),
  };
};

// Throws when the customer asks for the airport transfer but it is switched
// off or the pickup time falls outside the hours it runs.
export const assertAirportTransferBookable = (
  settings: SiteSettings,
  pickupTime: string | undefined,
) => {
  if (!settings.airportTransferEnabled) {
    throw new Error(`${settings.airportTransferName} is not available at the moment`);
  }

  const time = pickupTime || "10:00";
  if (
    time < settings.airportTransferStartTime ||
    time > settings.airportTransferEndTime
  ) {
    throw new Error(
      `${settings.airportTransferName} is only available for pickups between ${settings.airportTransferStartTime} and ${settings.airportTransferEndTime}`,
    );
  }
};
