export interface DashboardSummaryDto {
  id: string;
  subDashboardId: string;
  name: string;
  description?: string | null;
  dashboardType: string;
  chartType: string;
  issueType: string;
  labelFilterMode: string;
  labelCount: number;
  showContributors: boolean;
  repositoryCount: number;
  projectCount: number;
  updatedAt: string;
}

export interface DashboardDto {
  id: string;
  subDashboardId: string;
  name: string;
  description?: string | null;
  dashboardType: string;
  chartType: string;
  issueType: string;
  labelFilterMode: string;
  labelIds: string[];
  showContributors: boolean;
  repositoryIds: string[];
  projectIds: string[];
  createdAt: string;
  updatedAt: string;
  folders?: DashboardFolderDto[];
}

export interface DashboardFolderDto {
  id: string;
  name: string;
  folderType: string;
  sortOrder: number;
  children: DashboardFolderDto[];
}

export interface SubDashboardDto {
  id: string;
  name: string;
  sortOrder: number;
  isSystemDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardIssueCountsDto {
  total: number;
  open: number;
  closed: number;
  pullRequests: number;
}

export interface DashboardIssueMatrixPeriodDto {
  periodKey: string;
  periodLabel: string;
  bugOpenCount: number;
  bugClosedCount: number;
  taskOpenCount: number;
  taskClosedCount: number;
  openTotal: number;
  closedTotal: number;
  bugOpenPercentage: number;
  taskOpenPercentage: number;
  bugClosedPercentage: number;
  taskClosedPercentage: number;
}

export interface ContributorIssueCountDto {
  login: string;
  openIssues: number;
  closedIssues: number;
  totalIssues: number;
}

export interface LabelIssueCountDto {
  name: string;
  count: number;
}

export interface DashboardDynamicMetricsDto {
  dashboardId: string;
  repositoryCount: number;
  projectCount: number;
  issueCounts: DashboardIssueCountsDto;
  issueMatrix: DashboardIssueMatrixPeriodDto[];
  contributors: ContributorIssueCountDto[];
  velocity: VelocityDataPoint[];
  labelBreakdown: LabelIssueCountDto[];
  commitProgress: CommitProgressDataPoint[];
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
  issuesCount: number;
  projectsCount: number;
  lastSyncAt?: string | null;
}

export interface IssueDto {
  id: string;
  number: number;
  title: string;
  state: string;
  isPullRequest: boolean;
  authorLogin: string;
  updatedAt: string;
  labels: string[];
  url?: string | null;
}

export interface LabelDto {
  id: string;
  name: string;
  color: string;
  description?: string | null;
  repositoryId: string;
}

export interface DashboardIssuesDto {
  dashboardId: string;
  total: number;
  items: IssueDto[];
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

export interface CommitProgressDataPoint {
  date: string;
  commits: number;
  linesAdded: number;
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

export interface AdminUserDto {
  id: string;
  tenantId: string;
  username: string;
  role: string;
  isActive: boolean;
  requestedAdmin: boolean;
  isPlatformAdmin: boolean;
  createdAt: string;
}

export interface SearchResultItem {
  type: "repository" | "dashboard" | "issue" | "project";
  id: string;
  title: string;
  subtitle?: string | null;
  url?: string | null;
  subDashboardId?: string | null;
}

export interface ProjectDto {
  id: string;
  gitHubNodeId: string;
  title: string;
  description?: string | null;
  status: string;
  repositoryId?: string | null;
  repositoryFullName?: string | null;
  issuesCount: number;
}

export interface PriorityScoreDto {
  issueId: string;
  title: string;
  score: number;
}

export interface AnomalyAlertDto {
  type: string;
  message: string;
  detectedAt: string;
}

export interface LabelSuggestionDto {
  label: string;
  confidence: number;
}

export interface AuditLogEntryDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  performedBy: string;
  timestamp: string;
  details?: string | null;
}
