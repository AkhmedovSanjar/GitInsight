-- InitialCreate baseline script for GitInsight
-- Generated manually from IMPLEMENTATION_PLAN.md schema.

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS github_connections (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    auth_type SMALLINT NOT NULL,
    encrypted_token TEXT NOT NULL,
    github_user_id BIGINT NOT NULL,
    github_login VARCHAR(100) NOT NULL,
    scopes TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_sync_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_github_connections_tenant_user ON github_connections(tenant_id, github_user_id);

CREATE TABLE IF NOT EXISTS repositories (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    github_id BIGINT NOT NULL,
    full_name VARCHAR(300) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    default_branch VARCHAR(100) NOT NULL DEFAULT 'main',
    star_count INT NOT NULL DEFAULT 0,
    fork_count INT NOT NULL DEFAULT 0,
    language VARCHAR(50),
    last_sync_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_repositories_tenant_github ON repositories(tenant_id, github_id);

CREATE TABLE IF NOT EXISTS labels (
    id UUID PRIMARY KEY,
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(10),
    description TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_labels_repo_github ON labels(repository_id, github_id);

CREATE TABLE IF NOT EXISTS milestones (
    id UUID PRIMARY KEY,
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    state SMALLINT NOT NULL,
    due_on TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_milestones_repo_github ON milestones(repository_id, github_id);

CREATE TABLE IF NOT EXISTS issues (
    id UUID PRIMARY KEY,
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    github_id BIGINT NOT NULL,
    number INT NOT NULL,
    title VARCHAR(500) NOT NULL,
    body TEXT,
    state SMALLINT NOT NULL,
    is_pull_request BOOLEAN NOT NULL DEFAULT FALSE,
    author_login VARCHAR(100),
    assignee_logins JSONB DEFAULT '[]',
    milestone_id UUID REFERENCES milestones(id),
    created_at TIMESTAMPTZ NOT NULL,
    closed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_issues_repo_github ON issues(repository_id, github_id);

CREATE TABLE IF NOT EXISTS issue_labels (
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    label_id UUID NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (issue_id, label_id)
);

CREATE TABLE IF NOT EXISTS dashboards (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(200) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_dashboards_tenant ON dashboards(tenant_id);

CREATE TABLE IF NOT EXISTS dashboard_folders (
    id UUID PRIMARY KEY,
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    parent_folder_id UUID REFERENCES dashboard_folders(id),
    name VARCHAR(200) NOT NULL,
    folder_type SMALLINT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    filter_field VARCHAR(50),
    filter_operator SMALLINT,
    filter_value TEXT
);
CREATE INDEX IF NOT EXISTS ix_folders_dashboard ON dashboard_folders(dashboard_id);
CREATE INDEX IF NOT EXISTS ix_folders_parent ON dashboard_folders(parent_folder_id);

CREATE TABLE IF NOT EXISTS sync_jobs (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    connection_id UUID NOT NULL REFERENCES github_connections(id),
    status SMALLINT NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    items_synced INT NOT NULL DEFAULT 0,
    error_message TEXT
);
CREATE INDEX IF NOT EXISTS ix_sync_jobs_tenant_status ON sync_jobs(tenant_id, status);

CREATE TABLE IF NOT EXISTS audit_log (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    performed_by VARCHAR(200) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    details JSONB
);
CREATE INDEX IF NOT EXISTS ix_audit_log_tenant_time ON audit_log(tenant_id, timestamp DESC);
