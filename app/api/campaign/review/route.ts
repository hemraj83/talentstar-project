import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import {
  getSubmission,
  getCampaign,
  updateSubmission,
  updateCampaign,
} from "@/lib/campaignStore"
import { addCoins } from "@/lib/wallet"
import { createTransaction } from "@/lib/db"
import { invalidateWalletCache } from "@/lib/walletCache"
import { createNotification } from "@/lib/notificationStore"
import { recordCreatorBrandLedger } from "@/lib/financialLedger"
import { getIdempotentResponse, setIdempotentResponse } from "@/lib/idempotency"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      submissionId?: string
      status?: "approved" | "rejected"
      feedback?: string
      idempotencyKey?: string
    }
    const submissionId = String(body.submissionId ?? "").trim()
    const status = body.status === "approved" || body.status === "rejected" ? body.status : null
    const feedback = String(body.feedback ?? "").trim().slice(0, 500)
    const idempotencyKey = String(body.idempotencyKey ?? "").trim()

    if (!submissionId) return apiError("submissionId is required", 400)
    if (!status) return apiError("status must be approved or rejected", 400)
    if (!idempotencyKey) return apiError("idempotencyKey is required", 400)

    const submission = await getSubmission(submissionId)
    if (!submission) return apiError("Submission not found", 404)
    if (submission.status !== "submitted") return apiError("Submission already reviewed", 400)
    const idempotencyUserId = submission.creatorId

    const hit = getIdempotentResponse(idempotencyUserId, idempotencyKey)
    if (hit) {
      return new NextResponse(hit.body, {
        status: hit.status,
        headers: { "Content-Type": "application/json" },
      })
    }

    const campaign = await getCampaign(submission.campaignId)
    if (!campaign) return apiError("Campaign not found", 404)

    await updateSubmission(submissionId, { status, feedback })

    if (status === "approved") {
      if (campaign.budget < campaign.rewardPerCreator) {
        await updateSubmission(submissionId, { status: "submitted", feedback: undefined })
        return apiError("Insufficient campaign budget", 400)
      }

      await addCoins(submission.creatorId, campaign.rewardPerCreator, {
        bucket: "locked",
      })
      invalidateWalletCache(submission.creatorId)
      await createTransaction({
        fromUserId: "brand",
        toUserId: submission.creatorId,
        videoId: submission.videoId,
        amount: campaign.rewardPerCreator,
        type: "brand_deal",
        createdAt: new Date().toISOString(),
        creditBucket: "locked",
      })

      await recordCreatorBrandLedger(submission.creatorId, campaign.rewardPerCreator).catch(() => {})

      await updateCampaign(submission.campaignId, {
        budget: campaign.budget - campaign.rewardPerCreator,
      })

      await createNotification({
        userId: submission.creatorId,
        type: "submission_approved",
        actorId: submission.campaignId,
        videoId: submission.videoId,
      })
    } else {
      await createNotification({
        userId: submission.creatorId,
        type: "submission_rejected",
        actorId: submission.campaignId,
        videoId: submission.videoId,
      })
    }

    const payload = { success: true }
    setIdempotentResponse(idempotencyUserId, idempotencyKey, 200, payload)
    return NextResponse.json(payload)
  } catch (e) {
    logApiError(e, { route: "/api/campaign/review" })
    return apiError("Review failed", 500)
  }
}
