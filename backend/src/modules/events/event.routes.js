import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { loadUser } from "../users/user.middleware.js";
import { withFamily } from "../families/family.middleware.js";
import {
  eventParamsSchema,
  familyParamsSchema,
  createEventSchema,
  updateEventSchema,
} from "./event.schemas.js";
import * as eventService from "./event.service.js";
import { publishFamily } from "../../config/realtime.js";

const router = Router();

router.use(authenticate, loadUser);

router.get(
  "/:familyId/events",
  validate({ params: familyParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ items: await eventService.listEvents(req.familyId) });
  },
);

router.post(
  "/:familyId/events",
  validate({ params: familyParamsSchema, body: createEventSchema }),
  withFamily,
  async (req, res) => {
    const event = await eventService.createEvent(req.familyId, req.body);
    publishFamily(req.familyId, { type: "events:changed" });
    res.status(201).json({ event });
  },
);

router.get(
  "/:familyId/events/:eventId",
  validate({ params: eventParamsSchema }),
  withFamily,
  async (req, res) => {
    res.json({ event: await eventService.getEventById(req.familyId, req.params.eventId) });
  },
);

router.patch(
  "/:familyId/events/:eventId",
  validate({ params: eventParamsSchema, body: updateEventSchema }),
  withFamily,
  async (req, res) => {
    const event = await eventService.updateEvent(req.familyId, req.params.eventId, req.body);
    publishFamily(req.familyId, { type: "events:changed" });
    res.json({ event });
  },
);

router.delete(
  "/:familyId/events/:eventId",
  validate({ params: eventParamsSchema }),
  withFamily,
  async (req, res) => {
    const result = await eventService.deleteEvent(req.familyId, req.params.eventId);
    publishFamily(req.familyId, { type: "events:changed" });
    res.json(result);
  },
);

export default router;
