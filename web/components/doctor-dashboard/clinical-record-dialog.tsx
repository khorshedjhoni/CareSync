"use client";

import { useEffect, useState } from "react";
import { FileDown, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiError, apiRequest, getApiErrorMessage } from "@/lib/api";
import type { ConsultationNote, Prescription, PrescriptionItem } from "@/lib/clinical-types";

type Props = {
  appointmentId: string | null;
  canEdit: boolean;
  onClose: () => void;
};

const emptyItem = (): PrescriptionItem => ({ medicine: "", dosage: "", frequency: "", duration: "", instructions: "" });

export function ClinicalRecordDialog({ appointmentId, canEdit, onClose }: Props) {
  const open = Boolean(appointmentId);
  const [loading, setLoading] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savingRx, setSavingRx] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [note, setNote] = useState({ diagnosisSummary: "", observations: "", advice: "", followUp: "" });
  const [items, setItems] = useState<PrescriptionItem[]>([emptyItem()]);
  const [additionalNotes, setAdditionalNotes] = useState("");

  useEffect(() => {
    if (!appointmentId) return;
    const id = appointmentId;
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [noteRes, rxRes] = await Promise.all([
          apiRequest<{ consultationNote: ConsultationNote | null }>(`/api/appointments/${encodeURIComponent(id)}/consultation-note`),
          apiRequest<{ prescription: Prescription | null }>(`/api/appointments/${encodeURIComponent(id)}/prescription`),
        ]);
        if (cancelled) return;
        if (noteRes.consultationNote) {
          setNote({
            diagnosisSummary: noteRes.consultationNote.diagnosisSummary,
            observations: noteRes.consultationNote.observations,
            advice: noteRes.consultationNote.advice,
            followUp: noteRes.consultationNote.followUp ?? "",
          });
        } else {
          setNote({ diagnosisSummary: "", observations: "", advice: "", followUp: "" });
        }
        if (rxRes.prescription) {
          setItems(rxRes.prescription.items.length ? rxRes.prescription.items : [emptyItem()]);
          setAdditionalNotes(rxRes.prescription.additionalNotes ?? "");
        } else {
          setItems([emptyItem()]);
          setAdditionalNotes("");
        }
      } catch (e) {
        if (!cancelled) toast.error(getApiErrorMessage(e, "Could not load clinical records."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [appointmentId]);

  async function saveNote() {
    if (!appointmentId) return;
    setSavingNote(true);
    try {
      await apiRequest(`/api/appointments/${encodeURIComponent(appointmentId)}/consultation-note`, {
        method: "PUT",
        body: JSON.stringify({
          diagnosisSummary: note.diagnosisSummary,
          observations: note.observations,
          advice: note.advice,
          followUp: note.followUp || null,
        }),
      });
      toast.success("Consultation note saved.");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not save consultation note."));
    } finally {
      setSavingNote(false);
    }
  }

  async function savePrescription() {
    if (!appointmentId) return;
    setSavingRx(true);
    try {
      await apiRequest(`/api/appointments/${encodeURIComponent(appointmentId)}/prescription`, {
        method: "PUT",
        body: JSON.stringify({
          items: items.map((item) => ({
            medicine: item.medicine,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            instructions: item.instructions || null,
          })),
          additionalNotes: additionalNotes || null,
        }),
      });
      toast.success("Prescription saved.");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not save prescription."));
    } finally {
      setSavingRx(false);
    }
  }

  async function download(kind: "consultation-note" | "prescription") {
    if (!appointmentId) return;
    setDownloading(kind);
    try {
      const response = await fetch(`/api/appointments/${encodeURIComponent(appointmentId)}/${kind}/pdf`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/pdf" },
      });
      if (!response.ok) {
        const text = await response.text();
        let message = "Could not download the document.";
        try { const json = JSON.parse(text) as { error?: { message?: string } }; if (json.error?.message) message = json.error.message; } catch {}
        throw new ApiError(response.status, "DOWNLOAD_FAILED", message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `caresync-${kind}-${appointmentId}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not download the document."));
    } finally {
      setDownloading(null);
    }
  }

  function updateItem(index: number, patch: Partial<PrescriptionItem>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Clinical records</DialogTitle>
          <DialogDescription>
            {canEdit ? "Create or update consultation notes and prescriptions for this appointment." : "View consultation notes and prescriptions for this appointment."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading records...</div>
        ) : (
          <div className="space-y-8 py-2">
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-heading text-xl text-foreground">Consultation note</h3>
                <Button type="button" variant="outline" size="sm" onClick={() => void download("consultation-note")} disabled={Boolean(downloading)}>
                  {downloading === "consultation-note" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}Download PDF
                </Button>
              </div>
              <div className="grid gap-4">
                <div className="space-y-2"><label className="text-sm font-medium text-foreground" htmlFor="diagnosisSummary">Diagnosis summary</label><textarea id="diagnosisSummary" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={note.diagnosisSummary} onChange={(e) => setNote((p) => ({ ...p, diagnosisSummary: e.target.value }))} disabled={!canEdit} /></div>
                <div className="space-y-2"><label className="text-sm font-medium text-foreground" htmlFor="observations">Observations</label><textarea id="observations" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={note.observations} onChange={(e) => setNote((p) => ({ ...p, observations: e.target.value }))} disabled={!canEdit} /></div>
                <div className="space-y-2"><label className="text-sm font-medium text-foreground" htmlFor="advice">Advice</label><textarea id="advice" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={note.advice} onChange={(e) => setNote((p) => ({ ...p, advice: e.target.value }))} disabled={!canEdit} /></div>
                <div className="space-y-2"><label className="text-sm font-medium text-foreground" htmlFor="followUp">Follow-up (optional)</label><Input id="followUp" value={note.followUp} onChange={(e) => setNote((p) => ({ ...p, followUp: e.target.value }))} disabled={!canEdit} /></div>
              </div>
              {canEdit && <Button type="button" onClick={() => void saveNote()} disabled={savingNote}>{savingNote ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}Save consultation note</Button>}
            </section>

            <section className="space-y-4 border-t border-border pt-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-heading text-xl text-foreground">Prescription</h3>
                <Button type="button" variant="outline" size="sm" onClick={() => void download("prescription")} disabled={Boolean(downloading)}>
                  {downloading === "prescription" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}Download PDF
                </Button>
              </div>
              <div className="space-y-4">
                {items.map((item, index) => (
                  <div key={index} className="rounded-2xl border border-border bg-background/50 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">Medicine {index + 1}</p>
                      {canEdit && items.length > 1 && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}>
                          <Trash2 aria-hidden="true" />Remove
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2"><label className="text-sm font-medium text-foreground">Medicine</label><Input value={item.medicine} onChange={(e) => updateItem(index, { medicine: e.target.value })} disabled={!canEdit} /></div>
                      <div className="space-y-2"><label className="text-sm font-medium text-foreground">Dosage</label><Input value={item.dosage} onChange={(e) => updateItem(index, { dosage: e.target.value })} disabled={!canEdit} /></div>
                      <div className="space-y-2"><label className="text-sm font-medium text-foreground">Frequency</label><Input value={item.frequency} onChange={(e) => updateItem(index, { frequency: e.target.value })} disabled={!canEdit} /></div>
                      <div className="space-y-2"><label className="text-sm font-medium text-foreground">Duration</label><Input value={item.duration} onChange={(e) => updateItem(index, { duration: e.target.value })} disabled={!canEdit} /></div>
                      <div className="space-y-2 sm:col-span-2"><label className="text-sm font-medium text-foreground">Instructions (optional)</label><Input value={item.instructions ?? ""} onChange={(e) => updateItem(index, { instructions: e.target.value })} disabled={!canEdit} /></div>
                    </div>
                  </div>
                ))}
                {canEdit && <Button type="button" variant="outline" onClick={() => setItems((prev) => [...prev, emptyItem()])}><Plus aria-hidden="true" />Add medicine</Button>}
                <div className="space-y-2"><label className="text-sm font-medium text-foreground" htmlFor="additionalNotes">Additional notes (optional)</label><textarea id="additionalNotes" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)} disabled={!canEdit} /></div>
              </div>
              {canEdit && <Button type="button" onClick={() => void savePrescription()} disabled={savingRx}>{savingRx ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}Save prescription</Button>}
            </section>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
