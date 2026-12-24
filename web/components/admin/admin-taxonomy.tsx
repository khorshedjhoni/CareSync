"use client";

import { useEffect, useState } from "react";
import { Loader2, Tags } from "lucide-react";
import { toast } from "sonner";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, getApiErrorMessage } from "@/lib/api";

type Department = { id: string; name: string; slug: string; description: string; active: boolean; ordering: number };
type Condition = { id: string; name: string; slug: string; description: string; active: boolean; ordering: number; departmentId: string };

export function AdminTaxonomyPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDept, setNewDept] = useState({ name: "", slug: "", description: "", ordering: 0, active: true });
  const [newCond, setNewCond] = useState({ name: "", slug: "", description: "", ordering: 0, active: true, departmentId: "" });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [d, c] = await Promise.all([
        apiRequest<{ departments: Department[] }>("/api/admin/departments"),
        apiRequest<{ conditions: Condition[] }>("/api/admin/conditions"),
      ]);
      setDepartments(d.departments);
      setConditions(c.conditions);
      setNewCond((p) => (p.departmentId || !d.departments[0] ? p : { ...p, departmentId: d.departments[0]!.id }));
    } catch (e) {
      setError(getApiErrorMessage(e, "Could not load taxonomy."));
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
        const [d, c] = await Promise.all([
          apiRequest<{ departments: Department[] }>("/api/admin/departments"),
          apiRequest<{ conditions: Condition[] }>("/api/admin/conditions"),
        ]);
        if (cancelled) return;
        setDepartments(d.departments);
        setConditions(c.conditions);
        setNewCond((p) => (p.departmentId || !d.departments[0] ? p : { ...p, departmentId: d.departments[0]!.id }));
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load taxonomy."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, []);

  async function createDepartment() {
    try {
      await apiRequest("/api/admin/departments", { method: "POST", body: JSON.stringify(newDept) });
      toast.success("Department created.");
      setNewDept({ name: "", slug: "", description: "", ordering: 0, active: true });
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not create department.")); }
  }

  async function toggleDepartment(d: Department) {
    try {
      await apiRequest(`/api/admin/departments/${encodeURIComponent(d.id)}`, { method: "PUT", body: JSON.stringify({ ...d, active: !d.active }) });
      toast.success("Department updated.");
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not update department.")); }
  }

  async function createCondition() {
    try {
      await apiRequest("/api/admin/conditions", { method: "POST", body: JSON.stringify(newCond) });
      toast.success("Condition created.");
      setNewCond((p) => ({ ...p, name: "", slug: "", description: "", ordering: 0, active: true }));
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not create condition.")); }
  }

  async function toggleCondition(c: Condition) {
    try {
      await apiRequest(`/api/admin/conditions/${encodeURIComponent(c.id)}`, { method: "PUT", body: JSON.stringify({ ...c, active: !c.active }) });
      toast.success("Condition updated.");
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not update condition.")); }
  }

  return (
    <section id="admin-taxonomy" className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center gap-2"><Tags className="size-5 text-primary" aria-hidden="true" /><h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Departments & conditions</h2></div>
      <p className="mt-1.5 text-sm text-muted-foreground">Manage taxonomy used by doctor discovery and profiles.</p>
      {loading ? <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading taxonomy...</div> : error ? <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div> : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Departments</h3>
            <div className="mt-3 grid gap-2">
              {departments.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-3 py-2 text-sm">
                  <div><p className="font-medium text-foreground">{d.name}</p><p className="text-xs text-muted-foreground">{d.slug} · {d.active ? "Active" : "Inactive"}</p></div>
                  <Button type="button" variant="outline" size="sm" onClick={() => void toggleDepartment(d)}>{d.active ? "Deactivate" : "Activate"}</Button>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2 rounded-xl border border-border/70 p-3">
              <p className="text-sm font-medium text-foreground">Add department</p>
              <Input placeholder="Name" value={newDept.name} onChange={(e) => setNewDept((p) => ({ ...p, name: e.target.value }))} />
              <Input placeholder="Slug (optional)" value={newDept.slug} onChange={(e) => setNewDept((p) => ({ ...p, slug: e.target.value }))} />
              <Input placeholder="Description" value={newDept.description} onChange={(e) => setNewDept((p) => ({ ...p, description: e.target.value }))} />
              <Button type="button" onClick={() => void createDepartment()}>Create department</Button>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Conditions</h3>
            <div className="mt-3 grid gap-2">
              {conditions.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-3 py-2 text-sm">
                  <div><p className="font-medium text-foreground">{c.name}</p><p className="text-xs text-muted-foreground">{c.slug} · {c.active ? "Active" : "Inactive"}</p></div>
                  <Button type="button" variant="outline" size="sm" onClick={() => void toggleCondition(c)}>{c.active ? "Deactivate" : "Activate"}</Button>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2 rounded-xl border border-border/70 p-3">
              <p className="text-sm font-medium text-foreground">Add condition</p>
              <Input placeholder="Name" value={newCond.name} onChange={(e) => setNewCond((p) => ({ ...p, name: e.target.value }))} />
              <Input placeholder="Slug (optional)" value={newCond.slug} onChange={(e) => setNewCond((p) => ({ ...p, slug: e.target.value }))} />
              <Input placeholder="Description" value={newCond.description} onChange={(e) => setNewCond((p) => ({ ...p, description: e.target.value }))} />
              <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={newCond.departmentId} onChange={(e) => setNewCond((p) => ({ ...p, departmentId: e.target.value }))}>
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <Button type="button" onClick={() => void createCondition()}>Create condition</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
