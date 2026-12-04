import { Router } from "express";
import * as settingsController from "../controllers/settings.controller.js";
import { authenticate } from "../middlewares/authenticate.js";
import { adminOnly } from "../middlewares/adminOnly.js";
import { validate } from "../middlewares/validate.js";
import { updateSettingsSchema } from "../validators/settings.validator.js";

// Public: GET /api/settings
export const publicSettingsRoutes = Router();
publicSettingsRoutes.get("/", settingsController.getPublicSettings);

// Admin: GET and PATCH /api/admin/settings
export const adminSettingsRoutes = Router();
adminSettingsRoutes.use(authenticate, adminOnly);
adminSettingsRoutes.get("/", settingsController.getAdminSettings);
adminSettingsRoutes.patch(
  "/",
  validate(updateSettingsSchema),
  settingsController.updateSettings,
);
