/**
 * Brand Deal Campaign store – campaigns, applications, submissions.
 */

import path from "path"
import { promises as fs } from "fs"
import type { TalentCategory } from "@/lib/types"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const CAMPAIGNS_JSON = path.join(DATA_DIR, "campaigns.json")
const APPLICATIONS_JSON = path.join(DATA_DIR, "campaign-applications.json")
const SUBMISSIONS_JSON = path.join(DATA_DIR, "campaign-submissions.json")

export type CampaignStatus = "open" | "closed" | "completed"
export type ApplicationStatus = "pending" | "approved" | "rejected"
export type SubmissionStatus = "submitted" | "approved" | "rejected"

export type Campaign = {
  id: string
  brandName: string
  title: string
  description: string
  category: TalentCategory
  budget: number
  rewardPerCreator: number
  totalSlots: number
  filledSlots: number
  requirements: string[]
  mediaAssets: string[]
  deadline: string
  status: CampaignStatus
  createdAt: string
  /** JWT subject of brand user who created the campaign (for ownership checks). */
  ownerUserId?: string | null
}

export type CampaignApplication = {
  id: string
  campaignId: string
  creatorId: string
  message: string
  status: ApplicationStatus
  createdAt: string
}

export type CampaignSubmission = {
  id: string
  campaignId: string
  creatorId: string
  videoId: string
  status: SubmissionStatus
  feedback?: string
  createdAt: string
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

// ─── Campaigns ─────────────────────────────────────────────────────────────

async function readCampaigns(): Promise<Campaign[]> {
  const parsed = await safeRead<Campaign[]>(CAMPAIGNS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

async function writeCampaigns(campaigns: Campaign[]): Promise<void> {
  await safeWrite(CAMPAIGNS_JSON, campaigns)
}

export async function createCampaign(
  input: Omit<Campaign, "id" | "filledSlots" | "status" | "createdAt">,
): Promise<Campaign> {
  const campaigns = await readCampaigns()
  const c: Campaign = {
    ...input,
    id: makeId("camp"),
    filledSlots: 0,
    status: "open",
    createdAt: new Date().toISOString(),
  }
  campaigns.push(c)
  await writeCampaigns(campaigns)
  return c
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const campaigns = await readCampaigns()
  return campaigns.find((c) => c.id === id) ?? null
}

export async function listCampaigns(filters?: {
  category?: TalentCategory
  trending?: boolean
  openOnly?: boolean
}): Promise<Campaign[]> {
  let campaigns = await readCampaigns()
  if (filters?.category) {
    campaigns = campaigns.filter((c) => c.category === filters.category)
  }
  if (filters?.openOnly) {
    campaigns = campaigns.filter((c) => c.status === "open")
  }
  if (filters?.trending) {
    campaigns = campaigns
      .filter((c) => c.status === "open")
      .sort((a, b) => (b.totalSlots - b.filledSlots) - (a.totalSlots - a.filledSlots))
  } else {
    campaigns = campaigns.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }
  return campaigns
}

export async function updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign | null> {
  const campaigns = await readCampaigns()
  const idx = campaigns.findIndex((c) => c.id === id)
  if (idx < 0) return null
  campaigns[idx] = { ...campaigns[idx], ...updates }
  await writeCampaigns(campaigns)
  return campaigns[idx]
}

// ─── Applications ───────────────────────────────────────────────────────────

async function readApplications(): Promise<CampaignApplication[]> {
  const parsed = await safeRead<CampaignApplication[]>(APPLICATIONS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

async function writeApplications(apps: CampaignApplication[]): Promise<void> {
  await safeWrite(APPLICATIONS_JSON, apps)
}

export async function createApplication(input: Omit<CampaignApplication, "id" | "status" | "createdAt">): Promise<CampaignApplication> {
  const apps = await readApplications()
  const a: CampaignApplication = {
    ...input,
    id: makeId("app"),
    status: "pending",
    createdAt: new Date().toISOString(),
  }
  apps.push(a)
  await writeApplications(apps)
  return a
}

export async function getApplicationByCampaignAndCreator(campaignId: string, creatorId: string): Promise<CampaignApplication | null> {
  const apps = await readApplications()
  return apps.find((a) => a.campaignId === campaignId && a.creatorId === creatorId) ?? null
}

export async function getApplicationsByCampaign(campaignId: string): Promise<CampaignApplication[]> {
  const apps = await readApplications()
  return apps.filter((a) => a.campaignId === campaignId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function getApplicationsByCreator(creatorId: string): Promise<CampaignApplication[]> {
  const apps = await readApplications()
  return apps.filter((a) => a.creatorId === creatorId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function updateApplication(id: string, updates: Partial<CampaignApplication>): Promise<CampaignApplication | null> {
  const apps = await readApplications()
  const idx = apps.findIndex((a) => a.id === id)
  if (idx < 0) return null
  apps[idx] = { ...apps[idx], ...updates }
  await writeApplications(apps)
  return apps[idx]
}

export async function updateApplicationByCampaignCreator(campaignId: string, creatorId: string, updates: Partial<CampaignApplication>): Promise<CampaignApplication | null> {
  const apps = await readApplications()
  const idx = apps.findIndex((a) => a.campaignId === campaignId && a.creatorId === creatorId)
  if (idx < 0) return null
  apps[idx] = { ...apps[idx], ...updates }
  await writeApplications(apps)
  return apps[idx]
}

// ─── Submissions ───────────────────────────────────────────────────────────

async function readSubmissions(): Promise<CampaignSubmission[]> {
  const parsed = await safeRead<CampaignSubmission[]>(SUBMISSIONS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

async function writeSubmissions(subs: CampaignSubmission[]): Promise<void> {
  await safeWrite(SUBMISSIONS_JSON, subs)
}

export async function createSubmission(input: Omit<CampaignSubmission, "id" | "status" | "createdAt">): Promise<CampaignSubmission> {
  const subs = await readSubmissions()
  const s: CampaignSubmission = {
    ...input,
    id: makeId("sub"),
    status: "submitted",
    createdAt: new Date().toISOString(),
  }
  subs.push(s)
  await writeSubmissions(subs)
  return s
}

export async function getSubmission(id: string): Promise<CampaignSubmission | null> {
  const subs = await readSubmissions()
  return subs.find((s) => s.id === id) ?? null
}

export async function getSubmissionsByCampaign(campaignId: string): Promise<CampaignSubmission[]> {
  const subs = await readSubmissions()
  return subs.filter((s) => s.campaignId === campaignId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function getSubmissionsByCreator(creatorId: string): Promise<CampaignSubmission[]> {
  const subs = await readSubmissions()
  return subs.filter((s) => s.creatorId === creatorId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function updateSubmission(id: string, updates: Partial<CampaignSubmission>): Promise<CampaignSubmission | null> {
  const subs = await readSubmissions()
  const idx = subs.findIndex((s) => s.id === id)
  if (idx < 0) return null
  subs[idx] = { ...subs[idx], ...updates }
  await writeSubmissions(subs)
  return subs[idx]
}
