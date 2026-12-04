import type { RequestHandler } from "express";
import * as settingsService from "../services/settings.service.js";

export const getPublicSettings: RequestHandler = async (_req, res, next) => {
  try {
    const data = await settingsService.getPublicSettings();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getAdminSettings: RequestHandler = async (_req, res, next) => {
  try {
    const data = await settingsService.getSettings();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const updateSettings: RequestHandler = async (req, res, next) => {
  try {
    const data = await settingsService.updateSettings(req.body);
    res.status(200).json({
      success: true,
      message: "Settings updated",
      data,
    });
  } catch (error) {
    next(error);
  }
};
