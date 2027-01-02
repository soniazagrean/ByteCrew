export const REPORT_REASON_LABELS: Record<string, string> = {
  spam: 'Spam',
  inappropriate: 'Conținut neadecvat',
  copyright: 'Drepturi de autor',
  wrong_course: 'Materie greșită',
  corrupted_file: 'Fișier corupt',
  harassment: 'Hărțuire',
  hate_speech: 'Discurs instigator la ură',
  nudity: 'Nuditate',
  violence: 'Violență',
  self_harm: 'Auto-vătămare',
  misinformation: 'Informații false',
  other: 'Alt motiv',
};

export const AUDIT_ACTION_LABELS: Record<string, { label: string; tone: string }> = {
  user_banned: { label: 'Utilizator blocat', tone: 'bg-rose-50 text-rose-700' },
  user_unbanned: { label: 'Utilizator deblocat', tone: 'bg-emerald-50 text-emerald-700' },
  role_changed: { label: 'Rol schimbat', tone: 'bg-indigo-50 text-indigo-700' },
  report_dismissed: { label: 'Raportare respinsă', tone: 'bg-slate-100 text-slate-700' },
  content_removed: { label: 'Conținut eliminat', tone: 'bg-rose-50 text-rose-700' },
  reel_hidden: { label: 'Reel ascuns', tone: 'bg-amber-50 text-amber-700' },
  reel_removed: { label: 'Reel eliminat', tone: 'bg-rose-50 text-rose-700' },
  reel_restored: { label: 'Reel restabilit', tone: 'bg-emerald-50 text-emerald-700' },
  user_warned: { label: 'Autor avertizat', tone: 'bg-amber-50 text-amber-700' },
};

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
