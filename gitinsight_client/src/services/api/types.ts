export interface DashboardSummaryDto {
  id: string;
  name: string;
  description?: string | null;
  updatedAt: string;
}

export interface RepositoryDto {
  id: string;
  gitHubId: number;
  name: string;
  fullName: string;
  isPrivate: boolean;
  starCount: number;
  forkCount: number;
  language?: string | null;
}

export interface IssueDto {
  id: string;
  number: number;
  title: string;
  state: string;
  isPullRequest: boolean;
  authorLogin: string;
  updatedAt: string;
}

export interface SyncJobDto {
  id: string;
  status: string;
  startedAt?: string | null;
  completedAt?: string | null;
  itemsSynced: number;
  errorMessage?: string | null;
}

export interface ConnectionDto {
  id: string;
  tenantId: string;
  authType: string;
  gitHubLogin: string;
  scopes: string[];
  createdAt: string;
  lastSyncAt?: string | null;
}

export interface VelocityDataPoint {
  date: string;
  issuesClosed: number;
  issuesOpened: number;
}

export interface BugDensityDto {
  repositoryName: string;
  bugCount: number;
  totalCount: number;
  ratio: number;
}

export interface CycleTimeDto {
  repositoryName: string;
  averageDays: number;
  medianDays: number;
  p90Days: number;
}

export interface WorkloadDto {
  assignee: string;
  openIssues: number;
  closedIssues: number;
}

export interface HealthScoreDto {
  score: number;
  components: Record<string, number>;
}

export interface LoginResponse {
  accessToken: string;
  userId: string;
  tenantId: string;
  username: string;
  role: string;
  isPlatformAdmin: boolean;
}

export interface PendingUserDto {
  id: string;
  tenantId: string;
  username: string;
  requestedAdmin: boolean;
  requestedAt: string;
}
