"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Pencil, Tags } from "lucide-react";
import { toast } from "@/lib/toast";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  getApiErrorMessage,
  getApiErrorField,
} from "@/lib/api";

type Department = { id: string; name: string; slug: string; description: string; active: boolean; ordering: number };
type Condition = { id: string; name: string; slug: string; description: string; active: boolean; ordering: number; departmentId: string };

type DepartmentEditValues = { name: string; description: string; ordering: string };
type ConditionEditValues = { name: string; description: string; ordering: string; departmentId: string };

const DEPARTMENT_ERROR_FIELDS = new Set(["name", "description", "ordering"]);
const CONDITION_ERROR_FIELDS = new Set([
  "name",
  "description",
  "ordering",
  "departmentId",
]);

const selectClassName =
  "flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";

function clearFieldErrors(
  current: Record<string, string>,
  keys: string[],
): Record<string, string> {
  let changed = false;
  const next = { ...current };
  for (const key of keys) {
    if (key in next) {
      delete next[key];
      changed = true;
    }
  }
  return changed ? next : current;
}

function parseOrdering(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function AdminTaxonomyPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDept, setNewDept] = useState({ name: "", slug: "", description: "", ordering: 0, active: true });
  const [newCond, setNewCond] = useState({ name: "", slug: "", description: "", ordering: 0, active: true, departmentId: "" });

  const [editDeptTarget, setEditDeptTarget] = useState<Department | null>(null);
  const [editDeptValues, setEditDeptValues] = useState<DepartmentEditValues | null>(null);
  const [editDeptErrors, setEditDeptErrors] = useState<Record<string, string>>({});
  const [editDeptFormError, setEditDeptFormError] = useState<string | null>(null);
  const [savingDeptEdit, setSavingDeptEdit] = useState(false);

  const [editCondTarget, setEditCondTarget] = useState<Condition | null>(null);
  const [editCondValues, setEditCondValues] = useState<ConditionEditValues | null>(null);
  const [editCondErrors, setEditCondErrors] = useState<Record<string, string>>({});
  const [editCondFormError, setEditCondFormError] = useState<string | null>(null);
  const [savingCondEdit, setSavingCondEdit] = useState(false);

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
      await apiRequest(`/api/admin/departments/${encodeURIComponent(d.id)}`, { method: "PUT", body: JSON.stringify({ active: !d.active }) });
      toast.success("Department updated.");
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not update department.")); }
  }

  function openEditDepartment(department: Department) {
    setEditDeptTarget(department);
    setEditDeptValues({
      name: department.name,
      description: department.description,
      ordering: String(department.ordering),
    });
    setEditDeptErrors({});
    setEditDeptFormError(null);
  }

  function closeEditDepartment() {
    if (savingDeptEdit) {
      return;
    }
    setEditDeptTarget(null);
    setEditDeptValues(null);
    setEditDeptErrors({});
    setEditDeptFormError(null);
  }

  function updateEditDepartment(patch: Partial<DepartmentEditValues>) {
    setEditDeptValues((current) => (current ? { ...current, ...patch } : current));
    setEditDeptFormError(null);
    setEditDeptErrors((current) => clearFieldErrors(current, Object.keys(patch)));
  }

  async function handleEditDepartmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDeptTarget || !editDeptValues || savingDeptEdit) {
      return;
    }

    const errors: Record<string, string> = {};
    const name = editDeptValues.name.trim();
    const description = editDeptValues.description.trim();
    const ordering = parseOrdering(editDeptValues.ordering);

    if (!name) {
      errors.name = "Name is required.";
    }
    if (ordering === null) {
      errors.ordering = "Ordering must be a non-negative integer.";
    }
    if (Object.keys(errors).length > 0 || ordering === null) {
      setEditDeptErrors(errors);
      setEditDeptFormError(null);
      return;
    }

    const payload: { name?: string; description?: string; ordering?: number } = {};
    if (name !== editDeptTarget.name) {
      payload.name = name;
    }
    if (description !== editDeptTarget.description) {
      payload.description = description;
    }
    if (ordering !== editDeptTarget.ordering) {
      payload.ordering = ordering;
    }

    if (Object.keys(payload).length === 0) {
      setEditDeptErrors({});
      setEditDeptFormError("Change at least one field before saving.");
      return;
    }

    setEditDeptErrors({});
    setEditDeptFormError(null);
    setSavingDeptEdit(true);
    try {
      await apiRequest(`/api/admin/departments/${encodeURIComponent(editDeptTarget.id)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setEditDeptTarget(null);
      setEditDeptValues(null);
      toast.success("Department updated.");
      await load();
    } catch (e) {
      const message = getApiErrorMessage(e, "Could not update department.");
      const field = getApiErrorField(e);
      if (field && DEPARTMENT_ERROR_FIELDS.has(field)) {
        setEditDeptErrors({ [field]: message });
      } else {
        setEditDeptFormError(message);
      }
      toast.error(message);
    } finally {
      setSavingDeptEdit(false);
    }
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
      await apiRequest(`/api/admin/conditions/${encodeURIComponent(c.id)}`, { method: "PUT", body: JSON.stringify({ active: !c.active }) });
      toast.success("Condition updated.");
      await load();
    } catch (e) { toast.error(getApiErrorMessage(e, "Could not update condition.")); }
  }

  function openEditCondition(condition: Condition) {
    setEditCondTarget(condition);
    setEditCondValues({
      name: condition.name,
      description: condition.description,
      ordering: String(condition.ordering),
      departmentId: condition.departmentId,
    });
    setEditCondErrors({});
    setEditCondFormError(null);
  }

  function closeEditCondition() {
    if (savingCondEdit) {
      return;
    }
    setEditCondTarget(null);
    setEditCondValues(null);
    setEditCondErrors({});
    setEditCondFormError(null);
  }

  function updateEditCondition(patch: Partial<ConditionEditValues>) {
    setEditCondValues((current) => (current ? { ...current, ...patch } : current));
    setEditCondFormError(null);
    setEditCondErrors((current) => clearFieldErrors(current, Object.keys(patch)));
  }

  async function handleEditConditionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editCondTarget || !editCondValues || savingCondEdit) {
      return;
    }

    const errors: Record<string, string> = {};
    const name = editCondValues.name.trim();
    const description = editCondValues.description.trim();
    const ordering = parseOrdering(editCondValues.ordering);
    const departmentId = editCondValues.departmentId;
    const departmentChanged = departmentId !== editCondTarget.departmentId;

    if (!name) {
      errors.name = "Name is required.";
    }
    if (ordering === null) {
      errors.ordering = "Ordering must be a non-negative integer.";
    }
    if (departmentChanged && !departmentId) {
      errors.departmentId = "Department is required.";
    }
    if (Object.keys(errors).length > 0 || ordering === null) {
      setEditCondErrors(errors);
      setEditCondFormError(null);
      return;
    }

    const payload: {
      name?: string;
      description?: string;
      ordering?: number;
      departmentId?: string;
    } = {};
    if (name !== editCondTarget.name) {
      payload.name = name;
    }
    if (description !== editCondTarget.description) {
      payload.description = description;
    }
    if (ordering !== editCondTarget.ordering) {
      payload.ordering = ordering;
    }
    if (departmentChanged) {
      payload.departmentId = departmentId;
    }

    if (Object.keys(payload).length === 0) {
      setEditCondErrors({});
      setEditCondFormError("Change at least one field before saving.");
      return;
    }

    setEditCondErrors({});
    setEditCondFormError(null);
    setSavingCondEdit(true);
    try {
      await apiRequest(`/api/admin/conditions/${encodeURIComponent(editCondTarget.id)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setEditCondTarget(null);
      setEditCondValues(null);
      toast.success("Condition updated.");
      await load();
    } catch (e) {
      const message = getApiErrorMessage(e, "Could not update condition.");
      const field = getApiErrorField(e);
      if (field && CONDITION_ERROR_FIELDS.has(field)) {
        setEditCondErrors({ [field]: message });
      } else {
        setEditCondFormError(message);
      }
      toast.error(message);
    } finally {
      setSavingCondEdit(false);
    }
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
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-3 py-2 text-sm">
                  <div><p className="font-medium text-foreground">{d.name}</p><p className="text-xs text-muted-foreground">{d.slug} · {d.active ? "Active" : "Inactive"}</p></div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEditDepartment(d)}><Pencil aria-hidden="true" />Edit</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void toggleDepartment(d)}>{d.active ? "Deactivate" : "Activate"}</Button>
                  </div>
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
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-3 py-2 text-sm">
                  <div><p className="font-medium text-foreground">{c.name}</p><p className="text-xs text-muted-foreground">{c.slug} · {c.active ? "Active" : "Inactive"}</p></div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEditCondition(c)}><Pencil aria-hidden="true" />Edit</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void toggleCondition(c)}>{c.active ? "Deactivate" : "Activate"}</Button>
                  </div>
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

      <Dialog
        open={editDeptTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeEditDepartment();
          }
        }}
      >
        <DialogContent>
          {editDeptTarget && editDeptValues && (
            <form onSubmit={handleEditDepartmentSubmit} noValidate className="space-y-5">
              <DialogHeader>
                <DialogTitle>Edit department</DialogTitle>
                <DialogDescription>
                  Update the department name, description, or ordering. Only changed fields are saved.
                </DialogDescription>
              </DialogHeader>

              {editDeptFormError && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{editDeptFormError}</p>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="edit-department-name" className="block text-sm font-semibold text-foreground">
                  Name
                </label>
                <Input
                  id="edit-department-name"
                  name="name"
                  value={editDeptValues.name}
                  disabled={savingDeptEdit}
                  onChange={(event) => updateEditDepartment({ name: event.target.value })}
                  aria-invalid={Boolean(editDeptErrors.name)}
                  aria-describedby={editDeptErrors.name ? "edit-department-name-error" : undefined}
                />
                {editDeptErrors.name && (
                  <p id="edit-department-name-error" className="text-sm leading-6 text-destructive">
                    {editDeptErrors.name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-department-description" className="block text-sm font-semibold text-foreground">
                  Description
                </label>
                <Input
                  id="edit-department-description"
                  name="description"
                  value={editDeptValues.description}
                  disabled={savingDeptEdit}
                  onChange={(event) => updateEditDepartment({ description: event.target.value })}
                  aria-invalid={Boolean(editDeptErrors.description)}
                  aria-describedby={editDeptErrors.description ? "edit-department-description-error" : undefined}
                />
                {editDeptErrors.description && (
                  <p id="edit-department-description-error" className="text-sm leading-6 text-destructive">
                    {editDeptErrors.description}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-department-ordering" className="block text-sm font-semibold text-foreground">
                  Ordering
                </label>
                <Input
                  id="edit-department-ordering"
                  name="ordering"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={editDeptValues.ordering}
                  disabled={savingDeptEdit}
                  onChange={(event) => updateEditDepartment({ ordering: event.target.value })}
                  aria-invalid={Boolean(editDeptErrors.ordering)}
                  aria-describedby={editDeptErrors.ordering ? "edit-department-ordering-error" : undefined}
                />
                {editDeptErrors.ordering && (
                  <p id="edit-department-ordering-error" className="text-sm leading-6 text-destructive">
                    {editDeptErrors.ordering}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEditDepartment}
                  disabled={savingDeptEdit}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingDeptEdit} aria-busy={savingDeptEdit}>
                  {savingDeptEdit ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Pencil aria-hidden="true" />
                      Save changes
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={editCondTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeEditCondition();
          }
        }}
      >
        <DialogContent>
          {editCondTarget && editCondValues && (
            <form onSubmit={handleEditConditionSubmit} noValidate className="space-y-5">
              <DialogHeader>
                <DialogTitle>Edit condition</DialogTitle>
                <DialogDescription>
                  Update the condition name, description, ordering, or department. Only changed fields are saved.
                </DialogDescription>
              </DialogHeader>

              {editCondFormError && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{editCondFormError}</p>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="edit-condition-name" className="block text-sm font-semibold text-foreground">
                  Name
                </label>
                <Input
                  id="edit-condition-name"
                  name="name"
                  value={editCondValues.name}
                  disabled={savingCondEdit}
                  onChange={(event) => updateEditCondition({ name: event.target.value })}
                  aria-invalid={Boolean(editCondErrors.name)}
                  aria-describedby={editCondErrors.name ? "edit-condition-name-error" : undefined}
                />
                {editCondErrors.name && (
                  <p id="edit-condition-name-error" className="text-sm leading-6 text-destructive">
                    {editCondErrors.name}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-condition-description" className="block text-sm font-semibold text-foreground">
                  Description
                </label>
                <Input
                  id="edit-condition-description"
                  name="description"
                  value={editCondValues.description}
                  disabled={savingCondEdit}
                  onChange={(event) => updateEditCondition({ description: event.target.value })}
                  aria-invalid={Boolean(editCondErrors.description)}
                  aria-describedby={editCondErrors.description ? "edit-condition-description-error" : undefined}
                />
                {editCondErrors.description && (
                  <p id="edit-condition-description-error" className="text-sm leading-6 text-destructive">
                    {editCondErrors.description}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-condition-ordering" className="block text-sm font-semibold text-foreground">
                  Ordering
                </label>
                <Input
                  id="edit-condition-ordering"
                  name="ordering"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={editCondValues.ordering}
                  disabled={savingCondEdit}
                  onChange={(event) => updateEditCondition({ ordering: event.target.value })}
                  aria-invalid={Boolean(editCondErrors.ordering)}
                  aria-describedby={editCondErrors.ordering ? "edit-condition-ordering-error" : undefined}
                />
                {editCondErrors.ordering && (
                  <p id="edit-condition-ordering-error" className="text-sm leading-6 text-destructive">
                    {editCondErrors.ordering}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="edit-condition-department" className="block text-sm font-semibold text-foreground">
                  Department
                </label>
                <select
                  id="edit-condition-department"
                  name="departmentId"
                  value={editCondValues.departmentId}
                  disabled={savingCondEdit}
                  onChange={(event) => updateEditCondition({ departmentId: event.target.value })}
                  aria-invalid={Boolean(editCondErrors.departmentId)}
                  aria-describedby={editCondErrors.departmentId ? "edit-condition-department-error" : undefined}
                  className={selectClassName}
                >
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                {editCondErrors.departmentId && (
                  <p id="edit-condition-department-error" className="text-sm leading-6 text-destructive">
                    {editCondErrors.departmentId}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEditCondition}
                  disabled={savingCondEdit}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingCondEdit} aria-busy={savingCondEdit}>
                  {savingCondEdit ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Pencil aria-hidden="true" />
                      Save changes
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
