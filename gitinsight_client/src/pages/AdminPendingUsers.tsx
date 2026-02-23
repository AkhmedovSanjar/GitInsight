import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { useActivatePendingUser, usePendingUsers } from "@/hooks/useGitInsight";

const AdminPendingUsers = () => {
  const pending = usePendingUsers();
  const activate = useActivatePendingUser();

  return (
    <div className="animate-slide-in">
      <PageHeader title="Admin Activation Queue" description="Approve pending tenant users requesting admin activation" />

      {pending.isLoading && <div className="text-sm text-muted-foreground">Loading pending users...</div>}
      {pending.isError && <div className="text-sm text-destructive">Failed to load pending users (requires admin role).</div>}

      <div className="glass-panel rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Username</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Tenant</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Requested At</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody>
            {(pending.data || []).map((user) => (
              <tr key={user.id} className="border-b border-border/30">
                <td className="px-5 py-3 text-sm font-mono">{user.username}</td>
                <td className="px-5 py-3 text-xs text-muted-foreground font-mono">{user.tenantId}</td>
                <td className="px-5 py-3 text-xs text-muted-foreground">{new Date(user.requestedAt).toLocaleString()}</td>
                <td className="px-5 py-3 text-right">
                  <Button
                    size="sm"
                    disabled={activate.isPending}
                    onClick={async () => {
                      await activate.mutateAsync(user.id);
                    }}
                  >
                    Activate
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {(pending.data || []).length === 0 && !pending.isLoading && (
          <div className="px-5 py-5 text-sm text-muted-foreground">No pending users.</div>
        )}
      </div>
    </div>
  );
};

export default AdminPendingUsers;
