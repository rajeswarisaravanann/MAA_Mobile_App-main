import {
  ClinicianDraft,
  Entry,
  FeedActivity,
  InsuranceClaim,
  InsuranceClaimDocument,
  InsurancePolicy,
  KickLog,
  Profile,
  Reminder,
  SymptomLog,
} from "@/types";

export async function getProfile(db: any): Promise<Profile | null> {
  return null;
}

export async function saveProfile(db: any, payload: { name: string; dueDate: string; bloodType?: string; doctorName?: string; doctorPhone?: string; preferredVoice?: string; }) {
  return;
}

export async function upsertEntry(db: any, entry: { date: string; mood: string; energy: number; symptoms: string[]; notes: string; waterGlasses: number; weight: number | null; }) {
  return;
}

export async function getEntries(db: any): Promise<Entry[]> {
  return [];
}

export async function getTodayEntry(db: any, date: string): Promise<Entry | null> {
  return null;
}

export async function getReminders(db: any): Promise<Reminder[]> {
  return [];
}

export async function saveReminder(db: any, payload: { id?: number; title: string; remindAt: string; repeat: "none" | "daily" | "weekly"; }) {
  return;
}

export async function deleteReminder(db: any, id: number) {
  return;
}

export async function addSession(db: any, payload: { date: string; posesCompleted: string[]; durationSeconds: number; }) {
  return;
}

export async function getWeeklyStreak(db: any): Promise<number> {
  return 0;
}

export async function getStats(db: any) {
  return { sessions: 0, streak: 0, totalDuration: 0 };
}

export async function getCachedAffirmation(db: any, date: string): Promise<string | null> {
  return null;
}

export async function cacheAffirmation(db: any, date: string, text: string) {
  return;
}

export async function getFeedActivity(db: any): Promise<FeedActivity[]> {
  return [];
}

export async function setFeedLike(db: any, slug: string, liked: boolean) {
  return;
}

export async function setFeedSave(db: any, slug: string, saved: boolean) {
  return;
}

export async function addSymptomLog(db: any, payload: { date: string; symptom: string; severity: string; notes?: string; }) {
  return;
}

export async function getSymptomLogsByDate(db: any, date: string): Promise<SymptomLog[]> {
  return [];
}

export async function setKickCount(db: any, date: string, kicks: number) {
  return;
}

export async function getKickCount(db: any, date: string): Promise<number> {
  return 0;
}

export async function getClinicianDraft(db: any): Promise<ClinicianDraft | null> {
  return null;
}

export async function upsertClinicianDraft(db: any, payload: {
  medications: string;
  questions: string;
  notes: string;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  temperatureC: number | null;
  glucoseMgDl: number | null;
}) {
  return;
}

export async function getRecentEntriesForReport(db: any, days = 14): Promise<Entry[]> {
  return [];
}

export async function getRecentSymptomLogs(db: any, days = 14): Promise<SymptomLog[]> {
  return [];
}

export async function getInsurancePolicies(db: any): Promise<InsurancePolicy[]> {
  return [];
}

export async function saveInsurancePolicy(db: any, payload: {
  id?: number;
  provider: string;
  policyNumber: string;
  maternityCoveragePercent: number;
  deductible: number | null;
  outOfPocketLimit: number | null;
  maternityCoverLimit: number | null;
  renewalDate: string | null;
}) {
  return;
}

export async function getInsuranceClaims(db: any): Promise<InsuranceClaim[]> {
  return [];
}

export async function saveInsuranceClaim(db: any, payload: {
  policyId: number | null;
  title: string;
  status: string;
  estimatedAmount: number | null;
  submissionDeadline: string | null;
  notes: string;
}) {
  return;
}

export async function getInsuranceClaimDocuments(db: any, claimId: number): Promise<InsuranceClaimDocument[]> {
  return [];
}

export async function addInsuranceClaimDocument(db: any, claimId: number, uri: string, name: string, type: string) {
  return;
}
