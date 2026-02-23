import { useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Filter, CircleDot, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRepositories, useRepositoryIssues } from "@/hooks/useGitInsight";

const Issues = () => {
  const [filter, setFilter] = useState<"all" | "open" | "closed">("all");
  const [search, setSearch] = useState("");
  const repositoriesQuery = useRepositories();
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");

  const issuesQuery = useRepositoryIssues(selectedRepoId || repositoriesQuery.data?.[0]?.id);

  const issues = useMemo(() => {
    const base = issuesQuery.data || [];
    return base
      .filter((i) => (filter === "all" ? true : i.state.toLowerCase() === filter))
      .filter((i) => i.title.toLowerCase().includes(search.toLowerCase()));
  }, [issuesQuery.data, filter, search]);

  return (
    <div className="animate-slide-in">
      <PageHeader title="Issues" description="Browse and filter issues across repositories" />

      <div className="flex items-center gap-3 mb-4">
        <select
          className="bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground"
          value={selectedRepoId || repositoriesQuery.data?.[0]?.id || ""}
          onChange={(event) => setSelectedRepoId(event.target.value)}
        >
          {(repositoriesQuery.data || []).map((repo) => (
            <option key={repo.id} value={repo.id}>{repo.fullName}</option>
          ))}
        </select>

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
        <div className="flex-1" />
        <div className="flex items-center gap-2 glass-panel rounded-md px-3 py-1.5">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            type="text"
            placeholder="Filter issues..."
            className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none w-48"
          />
        </div>
        <Button variant="outline" size="sm" className="gap-1.5"><Filter className="h-3.5 w-3.5" /> Filters</Button>
      </div>

      {issuesQuery.isLoading && <div className="text-sm text-muted-foreground mb-3">Loading issues...</div>}
      {issuesQuery.isError && <div className="text-sm text-destructive mb-3">Failed to load issues.</div>}

      <div className="glass-panel rounded-lg overflow-hidden">
        {issues.map((issue, i) => (
          <div
            key={issue.id}
            className={cn(
              "flex items-center gap-4 px-5 py-3.5 hover:bg-accent/30 transition-colors",
              i < issues.length - 1 && "border-b border-border/50"
            )}
          >
            <CircleDot className={cn("h-4 w-4 flex-shrink-0", issue.state.toLowerCase() === "open" ? "text-success" : "text-muted-foreground")} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-sm font-medium text-foreground truncate">{issue.title}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono">#{issue.number}</span>
                <span>·</span>
                <span>{issue.authorLogin || "unknown"}</span>
              </div>
            </div>
            <span className="text-xs text-muted-foreground flex-shrink-0 w-40 text-right">{new Date(issue.updatedAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Issues;
