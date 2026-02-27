import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { useActivatePendingUser, useAdminUsers, useDeactivateUser, useDeleteUserWithData, usePendingUsers } from "@/hooks/useGitInsight";
import { toast } from "@/components/ui/sonner";

const AdminPendingUsers = () => {
  const pending = usePendingUsers();
  const users = useAdminUsers();
  const activate = useActivatePendingUser();
  const deactivate = useDeactivateUser();
  const deleteUser = useDeleteUserWithData();
  const [pendingDeleteUserId, setPendingDeleteUserId] = useState<string | null>(null);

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

      <div className="glass-panel rounded-lg overflow-hidden mt-4">
        <div className="px-5 py-3 border-b border-border/50 text-sm font-medium text-foreground">All Users</div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Username</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Tenant</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Role</th>
              <th className="text-left text-xs font-medium text-muted-foreground px-5 py-2.5">Status</th>
              <th className="text-right text-xs font-medium text-muted-foreground px-5 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(users.data || []).map((user) => (
              <tr key={user.id} className="border-b border-border/30">
                <td className="px-5 py-3 text-sm font-mono">{user.username}</td>
                <td className="px-5 py-3 text-xs text-muted-foreground font-mono">{user.tenantId}</td>
                <td className="px-5 py-3 text-xs text-muted-foreground">{user.role}</td>
                <td className="px-5 py-3 text-xs text-muted-foreground">{user.isActive ? "Active" : "Inactive"}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  {!user.isPlatformAdmin && !user.isActive && (
                    <Button size="sm" disabled={activate.isPending} onClick={async () => await activate.mutateAsync(user.id)}>
                      Activate
                    </Button>
                  )}
                  {!user.isPlatformAdmin && user.isActive && (
                    <Button size="sm" variant="outline" disabled={deactivate.isPending} onClick={async () => await deactivate.mutateAsync(user.id)}>
                      Deactivate
                    </Button>
                  )}
                  {!user.isPlatformAdmin && (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deleteUser.isPending}
                      onClick={() => setPendingDeleteUserId(user.id)}
                    >
                      Delete + Data
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(users.data || []).length === 0 && !users.isLoading && (
          <div className="px-5 py-5 text-sm text-muted-foreground">No users.</div>
        )}
      </div>

      <AlertDialog open={Boolean(pendingDeleteUserId)} onOpenChange={(open) => !open && setPendingDeleteUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User And Tenant Data?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the user and related tenant data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!pendingDeleteUserId) {
                  return;
                }

                try {
                  await deleteUser.mutateAsync(pendingDeleteUserId);
                  toast.success("User and data deleted.");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Delete failed.");
                } finally {
                  setPendingDeleteUserId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminPendingUsers;
