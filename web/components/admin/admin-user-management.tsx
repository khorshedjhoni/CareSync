"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Users } from "lucide-react";
import { toast } from "@/lib/toast";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import type { AuthUser } from "@/lib/auth-types";

type UsersResponse = { users: AuthUser[] };

export function AdminUserManagement({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load(query?: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query?.trim()) params.set("search", query.trim());
      const res = await apiRequest<UsersResponse>(`/api/admin/users${params.size ? `?${params.toString()}` : ""}`);
      setUsers(res.users);
    } catch (e) {
      setError(getApiErrorMessage(e, "Could not load users."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<UsersResponse>("/api/admin/users");
        if (cancelled) return;
        setUsers(res.users);
      } catch (e) {
        if (cancelled) return;
        setError(getApiErrorMessage(e, "Could not load users."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  async function updateStatus(user: AuthUser, accountStatus: "Active" | "Suspended") {
    setBusyId(user.id);
    try {
      const res = await apiRequest<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(user.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ accountStatus }),
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      toast.success(`User ${accountStatus === "Active" ? "reactivated" : "suspended"}.`);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not update user status."));
    } finally {
      setBusyId(null);
    }
  }

  async function updateRole(user: AuthUser, role: "PATIENT" | "DOCTOR") {
    setBusyId(user.id);
    try {
      const res = await apiRequest<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(user.id)}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      toast.success("User role updated.");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not update user role."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="size-5 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">User management</h2>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">Search users, suspend/reactivate accounts, and switch roles between Patient and Doctor.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load(search)} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div className="mt-5 flex gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" />
        <Button type="button" onClick={() => void load(search)} disabled={loading}>Search</Button>
      </div>

      {error && <div className="mt-5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading users...</div>
      ) : users.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No users found.</div>
      ) : (
        <div className="mt-6 grid gap-3">
          {users.map((user) => {
            const busy = busyId === user.id;
            const canManage = user.role !== "ADMIN";
            return (
              <article key={user.id} className="rounded-2xl border border-border bg-background/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{user.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground">{user.role}</span>
                      <span className={`rounded-full px-2.5 py-1 ${user.accountStatus === "Active" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>{user.accountStatus}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManage && user.accountStatus === "Active" && (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void updateStatus(user, "Suspended")}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Suspend</Button>
                    )}
                    {canManage && user.accountStatus === "Suspended" && (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void updateStatus(user, "Active")}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Reactivate</Button>
                    )}
                    {canManage && user.role === "PATIENT" && (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void updateRole(user, "DOCTOR")}>Make Doctor</Button>
                    )}
                    {canManage && user.role === "DOCTOR" && (
                      <Button type="button" variant="outline" disabled={busy} onClick={() => void updateRole(user, "PATIENT")}>Make Patient</Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
