import { useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Search, CircleDot, Bug, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { gitInsightApi } from "@/services/api/gitInsightApi";
import { useRepositories } from "@/hooks/useGitInsight";

type FilterType = "all" | "open" | "closed";

const Issues = () => {
  const repositoriesQuery = useRepositories();
  const repositories = repositoriesQuery.data || [];
  const [filter, setFilter] = useState<FilterType>("all");
  const [issueSearch, setIssueSearch] = useState("");
  const [repoSearch, setRepoSearch] = useState("");
  const [selectedRepoIds, setSelectedRepoIds] = useState<string[]>([]);
  const [showRepoPicker, setShowRepoPicker] = useState(false);
  const [initializedRepos, setInitializedRepos] = useState(false);

  useEffect(() => {
    if (!initializedRepos && repositories.length > 0) {
      setSelectedRepoIds(repositories.map((r) => r.id));
      setInitializedRepos(true);
    }
  }, [initializedRepos, repositories]);

  const visibleRepos = useMemo(() => {
    const term = repoSearch.trim().toLowerCase();
    if (!term) {
      return repositories;
    }

    return repositories.filter((r) => r.fullName.toLowerCase().includes(term));
  }, [repositories, repoSearch]);

  const issueQueries = useQueries({
    queries: selectedRepoIds.map((repoId) => ({
      queryKey: ["repoIssuesBoard", repoId],
      queryFn: () => gitInsightApi.listRepositoryIssues(repoId, 0, 1000),
      enabled: selectedRepoIds.length > 0,
      staleTime: 10000,
    })),
  });

  const allIssues = useMemo(() => {
    const repoMap = new Map(repositories.map((r) => [r.id, r.fullName]));
    return issueQueries.flatMap((query, index) => {
      const repoId = selectedRepoIds[index];
      const repoFullName = repoMap.get(repoId) || "unknown";
      return (query.data || []).map((issue) => ({ ...issue, repoId, repoFullName }));
    });
  }, [issueQueries, repositories, selectedRepoIds]);

  const filteredIssues = useMemo(() => {
    return allIssues
      .filter((issue) => (filter === "all" ? true : issue.state.toLowerCase() === filter))
      .filter((issue) => {
        const term = issueSearch.trim().toLowerCase();
        if (!term) {
          return true;
        }
        return (
          issue.title.toLowerCase().includes(term) ||
          issue.authorLogin.toLowerCase().includes(term) ||
          issue.repoFullName.toLowerCase().includes(term)
        );
      });
  }, [allIssues, filter, issueSearch]);

  const counts = useMemo(() => {
    const isBug = (title: string) => title.toLowerCase().includes("bug");
    const total = allIssues.length;
    const open = allIssues.filter((i) => i.state.toLowerCase() === "open").length;
    const closed = allIssues.filter((i) => i.state.toLowerCase() === "closed").length;
    const bugTotal = allIssues.filter((i) => isBug(i.title)).length;
    const bugOpen = allIssues.filter((i) => isBug(i.title) && i.state.toLowerCase() === "open").length;
    const bugClosed = allIssues.filter((i) => isBug(i.title) && i.state.toLowerCase() === "closed").length;

    return { total, open, closed, bugTotal, bugOpen, bugClosed };
  }, [allIssues]);

  const toggleRepo = (id: string) => {
    setSelectedRepoIds((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const loading = repositoriesQuery.isLoading || issueQueries.some((q) => q.isLoading);
  const error = repositoriesQuery.isError || issueQueries.some((q) => q.isError);

  return (
    <div className="animate-slide-in">
      <PageHeader title="Issues" description="Multi-repository issue explorer with sticky health cards" />

      <div className="sticky top-14 z-20 bg-background/90 backdrop-blur-sm pb-3">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-3">
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">All Issues</div><div className="text-xl font-semibold">{counts.total}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Open Issues</div><div className="text-xl font-semibold">{counts.open}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Closed Issues</div><div className="text-xl font-semibold">{counts.closed}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">All Bugs</div><div className="text-xl font-semibold">{counts.bugTotal}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Open Bugs</div><div className="text-xl font-semibold">{counts.bugOpen}</div></div>
          <div className="glass-panel rounded-lg p-3"><div className="text-xs text-muted-foreground">Closed Bugs</div><div className="text-xl font-semibold">{counts.bugClosed}</div></div>
        </div>

        <div className="glass-panel rounded-lg p-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowRepoPicker((v) => !v)}>
              <Layers className="h-3.5 w-3.5 mr-1" /> Repositories ({selectedRepoIds.length})
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds(repositories.map((r) => r.id))}>All</Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedRepoIds([])}>None</Button>
          </div>

          <div className="flex items-center gap-1 glass-panel rounded-md px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={issueSearch}
              onChange={(event) => setIssueSearch(event.target.value)}
              type="text"
              placeholder="Search issues, repo, author..."
              className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-64"
            />
          </div>

          <div className="flex items-center gap-1 glass-panel rounded-md p-1">
            {(["all", "open", "closed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "px-3 py-1.5 rounded text-xs font-medium transition-colors capitalize",
                  filter === f ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {showRepoPicker && (
          <div className="glass-panel rounded-lg p-3 mt-2">
            <div className="flex items-center gap-2 mb-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={repoSearch}
                onChange={(event) => setRepoSearch(event.target.value)}
                type="text"
                placeholder="Search repositories..."
                className="bg-input border border-border rounded-md px-3 py-1.5 text-sm text-foreground w-72"
              />
            </div>
            <div className="max-h-52 overflow-auto grid grid-cols-1 md:grid-cols-2 gap-1">
              {visibleRepos.map((repo) => (
                <label key={repo.id} className="text-sm text-foreground inline-flex items-center gap-2">
                  <input type="checkbox" checked={selectedRepoIds.includes(repo.id)} onChange={() => toggleRepo(repo.id)} />
                  {repo.fullName}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading && <div className="text-sm text-muted-foreground mb-3">Loading issues...</div>}
      {error && <div className="text-sm text-destructive mb-3">Failed to load issues.</div>}

      <div className="glass-panel rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Issue</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Repository</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Author</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Updated</th>
            </tr>
          </thead>
          <tbody>
            {filteredIssues.map((issue) => (
              <tr key={`${issue.repoId}:${issue.id}`} className="border-b border-border/30 hover:bg-accent/30 transition-colors">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <CircleDot className={cn("h-4 w-4", issue.state.toLowerCase() === "open" ? "text-success" : "text-muted-foreground")} />
                    <div className="min-w-0">
                      <div className="text-sm text-foreground truncate">{issue.title}</div>
                      <div className="text-xs text-muted-foreground font-mono">#{issue.number}</div>
                    </div>
                    {issue.title.toLowerCase().includes("bug") && <Bug className="h-3.5 w-3.5 text-warning" />}
                  </div>
                </td>
                <td className="px-5 py-3 text-sm text-muted-foreground">{issue.repoFullName}</td>
                <td className="px-5 py-3 text-sm text-muted-foreground">{issue.authorLogin || "unknown"}</td>
                <td className="px-5 py-3 text-right text-xs text-muted-foreground">{new Date(issue.updatedAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredIssues.length === 0 && (
          <div className="px-5 py-6 text-sm text-muted-foreground">No issues for current repository selection/filters.</div>
        )}
      </div>
    </div>
  );
};

export default Issues;
