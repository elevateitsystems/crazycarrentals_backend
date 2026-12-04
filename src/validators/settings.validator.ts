import { z } from "zod";

const timeOfDay = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm, for example 08:00");

export const updateSettingsSchema = z
  .object({
    airportTransferEnabled: z.boolean().optional(),
    airportTransferName: z.string().trim().min(2).max(80).optional(),
    airportTransferPrice: z
      .number()
      .nonnegative("Price cannot be negative")
      .max(10000, "Price is too high")
      .optional(),
    airportTransferDescription: z.string().trim().max(1000).optional(),
    airportTransferStartTime: timeOfDay.optional(),
    airportTransferEndTime: timeOfDay.optional(),

    freeCancellationHours: z.number().int().min(0).max(720).optional(),
    cancellationPolicy: z.string().trim().max(5000).optional(),

    termsAcknowledgement: z.string().trim().min(10).max(500).optional(),
    termsAndConditions: z.string().max(100000).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "No fields to update",
  });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
