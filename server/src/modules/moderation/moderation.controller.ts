import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/sendResponse.js";
import service from "./moderation.service.js";

const send = (fn: (req: any, res: any) => unknown) => asyncHandler(async (req, res) => {
  sendResponse(res, 200, "OK", await fn(req, res));
});
export default {
  list: send((_req, res) => service.list(res.locals.validatedQuery)),
  detail: send((req) => service.detail(req.params.id)),
  decide: send((req) => service.decide(req.params.id, req.user.userId, req.body.decision, req.body.reason)),
  reanalyze: send((req) => service.reanalyze(req.params.id)),
  mine: send((req) => service.mine(req.user.userId)),
};
