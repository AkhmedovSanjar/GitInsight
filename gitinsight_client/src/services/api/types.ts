export interface DashboardSummaryDto {
  id: string;
  subDashboardId: string;
  name: string;
  description?: string | null;
  dashboardType: string;
  chartType: string;
  issueType: string;
  labelFilterMode: string;
  issueMetricKey: string;
  issueMetricDisplayMode: string;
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
  issueMetricKey: string;
  issueMetricDisplayMode: string;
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

export interface IssueMetricPointDto {
  date: string;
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
  issueMetricSeries: IssueMetricPointDto[];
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
  issueType: string;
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

export interface DeliveryPeriodDto {
  start: string;
  end: string;
  label: string;
  cycleId: string | null;
}

export interface DeliveryCardsDto {
  tasksOpen: number;
  tasksClosed: number;
  tasksTotal: number;
  bugsOpen: number;
  bugsClosed: number;
  bugsTotal: number;
}

export interface DeliveryRepoBreakdownDto {
  repositoryId: string;
  repositoryFullName: string;
  tasksOpen: number;
  tasksClosed: number;
  bugsOpen: number;
  bugsClosed: number;
}

export interface DeliveryTeamBreakdownDto {
  teamId: string | null;
  teamName: string;
  colorHex: string;
  tasksOpen: number;
  tasksClosed: number;
  bugsOpen: number;
  bugsClosed: number;
}

export interface DeliveryLabelBreakdownDto {
  labelName: string;
  open: number;
  closed: number;
  total: number;
}

export interface DeliveryTrendPointDto {
  weekStart: string;
  opened: number;
  closed: number;
}

export interface BucketCountsDto {
  days7: number;
  days14: number;
  days28: number;
  days42: number;
  days56: number;
}

export interface AgingBucketsDto {
  days7: number;
  days14: number;
  days28: number;
  days42: number;
  days56: number;
  totalOpen: number;
}

export interface DeliveryCardBucketsDto {
  tasksOpen: BucketCountsDto;
  tasksClosed: BucketCountsDto;
  tasksTotal: BucketCountsDto;
  bugsOpen: BucketCountsDto;
  bugsClosed: BucketCountsDto;
  bugsTotal: BucketCountsDto;
}

export interface DeliveryMetricsDto {
  period: DeliveryPeriodDto;
  cards: DeliveryCardsDto;
  cardBuckets: DeliveryCardBucketsDto;
  byRepo: DeliveryRepoBreakdownDto[];
  byTeam: DeliveryTeamBreakdownDto[];
  byLabel: DeliveryLabelBreakdownDto[];
  trend: DeliveryTrendPointDto[];
  aging: AgingBucketsDto;
}

export type DeliveryPeriodKind = "current_cycle" | "last_30" | "custom" | "cycle";

export interface DeliveryMetricsQueryParams {
  period?: DeliveryPeriodKind;
  cycleId?: string;
  from?: string;
  to?: string;
  repos?: string[];
  teams?: string[];
}

export interface CycleDto {
  id: string;
  name: string;
  cycleKey: string;
  featureStartUtc: string;
  featureEndUtc: string;
  cooldownEndUtc: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCycleRequest {
  name: string;
  cycleKey?: string;
  featureStartUtc: string;
  featureEndUtc: string;
  cooldownEndUtc: string;
}

export type UpdateCycleRequest = CreateCycleRequest;

export interface IssueClassificationSettingsDto {
  bugLabels: string[];
  taskLabels: string[];
  featureLabels: string[];
  bugFallbackEnabled: boolean;
  bugFallbackKeywords: string[];
  priorityP0Label: string;
  priorityP1Label: string;
  priorityP2Label: string;
  updatedAt: string;
}

export type UpdateIssueClassificationSettingsRequest = Omit<IssueClassificationSettingsDto, "updatedAt">;

export interface OrganizationScopeDto {
  selectedOrganizations: string[];
  updatedAt: string;
}

export interface UpdateOrganizationScopeRequest {
  selectedOrganizations: string[];
}

export interface CycleSummaryDto {
  id: string;
  name: string;
  cycleKey: string;
  featureStartUtc: string;
  featureEndUtc: string;
  cooldownEndUtc: string;
}

export interface BurnupDayDto {
  dayIndex: number;
  date: string;
  scopeCumulative: number;
  closedCumulative: number;
}

export interface CycleBurnupDto {
  days: BurnupDayDto[];
  cooldownStartDayIndex: number;
}

export interface BugsIncomingPointDto {
  weekIndex: number;
  weekStartUtc: string;
  bugsCreated: number;
}

export interface MultiCycleBugPointDto {
  cycleId: string;
  cycleName: string;
  bugsOpened: number;
  bugsClosed: number;
}

export interface TasksVsBugsRatioPointDto {
  cycleId: string;
  cycleName: string;
  tasksClosed: number;
  bugsClosed: number;
}

export interface CycleRepoBreakdownDto {
  repositoryId: string;
  repositoryFullName: string;
  tasksOpen: number;
  tasksClosed: number;
  bugsOpen: number;
  bugsClosed: number;
}

export interface CycleTypeSummaryDto {
  tasksTotal: number;
  bugsTotal: number;
  openAtEndTasks: number;
  openAtEndBugs: number;
}

export interface CycleInsightsDto {
  cycle: CycleSummaryDto;
  burnup: CycleBurnupDto;
  bugsIncoming: BugsIncomingPointDto[];
  bugTrend: MultiCycleBugPointDto[];
  flow: DeliveryTrendPointDto[];
  ratio: TasksVsBugsRatioPointDto[];
  byRepoFeature: CycleRepoBreakdownDto[];
  byRepoCooldown: CycleRepoBreakdownDto[];
  byRepo: CycleRepoBreakdownDto[];
  type: CycleTypeSummaryDto;
  asOfUtc: string;
}

export type CycleInsightsFlowKind = "cycle" | "last_30" | "custom";

export interface CycleInsightsQueryParams {
  cycleId?: string;
  compareCount?: number;
  flow?: CycleInsightsFlowKind;
  flowFrom?: string;
  flowTo?: string;
  repos?: string[];
  teams?: string[];
}

export interface PullRequestDto {
  id: string;
  number: number;
  title: string;
  repositoryId: string;
  repoFullName: string;
  authorLogin: string;
  state: string;
  isDraft: boolean;
  headSha: string;
  headRef: string;
  baseRef: string;
  url?: string | null;
  createdAt: string;
  updatedAt: string;
  mergedAt?: string | null;
  failingChecksCount: number;
  hasFailingChecks: boolean;
}

export interface CheckRunDto {
  id: string;
  name: string;
  status: string;
  conclusion: string;
  startedAt?: string | null;
  completedAt?: string | null;
  detailsUrl?: string | null;
}

export interface PullRequestDetailDto {
  pullRequest: PullRequestDto;
  checks: CheckRunDto[];
}

export interface FlakyCheckPrDto {
  pullRequestId: string;
  number: number;
  title: string;
  url?: string | null;
  failureCount: number;
  lastFailureAt: string;
}

export interface FlakyCheckDto {
  name: string;
  repositoryId: string;
  repoFullName: string;
  failingPrCount: number;
  totalFailureCount: number;
  prs: FlakyCheckPrDto[];
}
