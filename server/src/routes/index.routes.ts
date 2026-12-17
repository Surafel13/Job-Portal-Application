import { Router } from "express"
import authRouter from "../modules/auth/auth.route.js"
import userRouter from "../modules/user/user.route.js"
import categoryRouter from "../modules/category/category.route.js"
import workerRouter from "../modules/worker/worker.route.js"
import skillRouter from "../modules/skill/skill.route.js"
import employerRouter from "../modules/employer/employer.route.js"
import resumeRouter from "../modules/resume/resume.route.js"
import jobRouter from "../modules/job/job.route.js"
import savedJobRouter from "../modules/savedJob/savedJob.route.js"
import applicantRouter from "../modules/applicant/applicant.route.js"
import applicationRouter from "../modules/application/application.route.js"
import searchJobsRouter from "../modules/search/search.route.js"
import reportRouter from "../modules/report/report.route.js"
import notificationRouter from "../modules/notification/notification.route.js"
import conversationRouter from "../modules/conversation/conversation.route.js"
import { requireAiEnabled } from "../middlewares/settings.middleware.js"

// admin only

import AdminRouter from "../modules/admin/admin.route.js"
import superAdminRouter from "../modules/superAdmin/superAdmin.route.js"
import systemSettingRouter from "../modules/systemSetting/systemSetting.route.js"

// ai

import recommendationRouter from "../modules/ai/recommendation/recommendation.route.js"
import semanticSearchRouter from "../modules/ai/semanticSearch/semanticSearch.route.js"
import jobDescriptionRouter from "../modules/ai/jobDescription/jobDescription.route.js";
import supportChatRouter from "../modules/ai/supportChat/supportChat.route.js";



const router: Router = Router();

router.use("/auth", authRouter)
router.use("/users", userRouter)
router.use("/categories", categoryRouter)
router.use("/workers", workerRouter)
router.use("/skills", skillRouter)
router.use("/employers", employerRouter)
router.use("/resumes", resumeRouter)
router.use("/jobs", jobRouter)
router.use("/saved-job", savedJobRouter)
router.use("/applicants", applicantRouter)
router.use("/application", applicationRouter)
router.use("/search", searchJobsRouter)
router.use("/report", reportRouter)
router.use("/notification", notificationRouter)
router.use("/conversations", conversationRouter)
router.use("/admin", AdminRouter)
router.use("/super-admin", superAdminRouter)
router.use("/settings", systemSettingRouter)
router.use("/recommendation", requireAiEnabled, recommendationRouter)
router.use("/semantic-search", requireAiEnabled, semanticSearchRouter)
router.use("/job-description", requireAiEnabled, jobDescriptionRouter);
router.use("/support-chat", requireAiEnabled, supportChatRouter);
export default router
