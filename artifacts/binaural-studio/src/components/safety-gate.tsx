import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function SafetyGate({ open, onAccept, onCancel }: { open: boolean; onAccept: () => void; onCancel: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setOk(false); onCancel(); } }}>
      <DialogContent data-testid="dialog-safety">
        <DialogHeader>
          <DialogTitle className="font-display uppercase tracking-widest">Before you listen</DialogTitle>
          <DialogDescription>Read and accept once. This device will remember.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          <li>Do not listen while driving or operating machinery.</li>
          <li>If you have a seizure disorder, talk to a doctor first.</li>
          <li>Keep the volume low. Raise it slowly, if at all.</li>
          <li>This is not medical advice.</li>
        </ul>
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(38_92%_56%)]" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="checkbox-safety" />
          <span>I have read this and understand.</span>
        </label>
        <DialogFooter>
          <button className="keycap h-10 px-4" onClick={() => { setOk(false); onCancel(); }} data-testid="button-safety-cancel">Cancel</button>
          <button className="keycap h-10 px-4" aria-pressed={ok} disabled={!ok} onClick={() => { setOk(false); onAccept(); }} data-testid="button-safety-accept">Accept and continue</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
