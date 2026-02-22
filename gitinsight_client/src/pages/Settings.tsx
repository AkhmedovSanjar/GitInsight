import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Building2, Link2, Shield, FileText, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

const tabs = [
  { id: "general", label: "General", icon: Building2 },
  { id: "connections", label: "Connections", icon: Link2 },
  { id: "security", label: "Security", icon: Shield },
  { id: "audit", label: "Audit Log", icon: FileText },
];

const Settings = () => {
  const [activeTab, setActiveTab] = useState("general");

  return (
    <div className="animate-slide-in">
      <PageHeader title="Settings" description="Manage tenant configuration and integrations" />

      <div className="flex gap-6">
        {/* Tabs */}
        <div className="w-48 flex-shrink-0">
          <nav className="space-y-0.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left",
                  activeTab === t.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 glass-panel rounded-lg p-6 max-w-2xl">
          {activeTab === "general" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Tenant Name</h3>
                <p className="text-xs text-muted-foreground mb-2">Your organization name as displayed across GitInsight.</p>
                <input
                  type="text"
                  defaultValue="Acme Corp"
                  className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Default Sync Interval</h3>
                <p className="text-xs text-muted-foreground mb-2">How often to automatically sync connected repositories.</p>
                <select className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
                  <option>Every 15 minutes</option>
                  <option>Every 30 minutes</option>
                  <option>Every hour</option>
                  <option>Every 6 hours</option>
                </select>
              </div>
              <div>
                <h3 className="text-sm font-medium text-foreground mb-1">Timezone</h3>
                <p className="text-xs text-muted-foreground mb-2">Used for scheduling and analytics date ranges.</p>
                <select className="w-full bg-input border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
                  <option>UTC</option>
                  <option>America/New_York</option>
                  <option>Europe/London</option>
                  <option>Asia/Tokyo</option>
                </select>
              </div>
              <Button size="sm" className="gap-1.5"><Save className="h-3.5 w-3.5" /> Save Changes</Button>
            </div>
          )}

          {activeTab === "connections" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">GitHub Connections</h3>
              <div className="flex items-center justify-between p-4 rounded-md border border-border bg-accent/30">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                    <Link2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-foreground">GitHub OAuth</div>
                    <div className="text-xs text-muted-foreground">Connected as @acme-bot · 14 repos</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-success font-medium">Active</span>
                  <Button variant="outline" size="sm">Reconnect</Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Security Settings</h3>
              <p className="text-sm text-muted-foreground">Configure access controls and token management.</p>
              <div className="text-xs text-muted-foreground italic">Security settings are available in the full version.</div>
            </div>
          )}

          {activeTab === "audit" && (
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Audit Log</h3>
              <p className="text-sm text-muted-foreground">Track actions performed by team members.</p>
              <div className="text-xs text-muted-foreground italic">Audit log is available in the full version.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
