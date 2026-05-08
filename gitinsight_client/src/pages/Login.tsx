import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useLogin, useRegister } from "@/hooks/useGitInsight";
import { useAuthStore } from "@/store/useAuthStore";

const Login = () => {
  const accessToken = useAuthStore((s) => s.accessToken);
  const login = useLogin();
  const register = useRegister();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companySlug, setCompanySlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const busy = login.isPending || register.isPending;

  if (accessToken) {
    return <Navigate to="/" replace />;
  }

  const slugPreview = useMemo(
    () => (companySlug || companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")),
    [companyName, companySlug]
  );

  return (
    <div className="min-h-screen bg-background gradient-mesh flex items-center justify-center p-6">
      <div className="glass-panel rounded-xl p-6 w-full max-w-md">
        <h1 className="text-xl font-semibold text-foreground mb-1">GitInsight</h1>
        <p className="text-sm text-muted-foreground mb-5">{mode === "login" ? "Login to your tenant workspace" : "Register tenant and request admin activation"}</p>

        <div className="flex gap-2 mb-4">
          <Button variant={mode === "login" ? "default" : "outline"} size="sm" onClick={() => setMode("login")}>Login</Button>
          <Button variant={mode === "register" ? "default" : "outline"} size="sm" onClick={() => setMode("register")}>Register</Button>
        </div>

        <div className="space-y-3">
          {mode === "register" && (
            <>
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm" />
              <input value={companySlug} onChange={(e) => setCompanySlug(e.target.value)} placeholder={`Company slug (${slugPreview || "my-company"})`} className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm" />
            </>
          )}
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm" />

          {error && <div className="text-xs text-destructive">{error}</div>}
          {message && <div className="text-xs text-success">{message}</div>}

          {mode === "login" ? (
            <Button
              className="w-full"
              disabled={busy || !username || !password}
              onClick={async () => {
                setError(null);
                setMessage(null);
                try {
                  await login.mutateAsync({ username, password });
                  window.location.replace("/");
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Login failed");
                }
              }}
            >
              Sign In
            </Button>
          ) : (
            <Button
              className="w-full"
              disabled={busy || !username || !password || !companyName}
              onClick={async () => {
                setError(null);
                setMessage(null);
                try {
                  const result = await register.mutateAsync({
                    username,
                    password,
                    companyName,
                    companySlug: slugPreview || `tenant-${Date.now()}`,
                  });
                  setMessage(`${result.message} Tenant: ${result.tenantId}`);
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : "Registration failed");
                }
              }}
            >
              Register & Request Activation
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
