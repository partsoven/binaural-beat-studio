import { Router, type IRouter } from "express";
import catalog from "@workspace/presets/catalog.json";

const router: IRouter = Router();

router.get("/presets", (_req, res) => {
  res.json(catalog);
});

export default router;
