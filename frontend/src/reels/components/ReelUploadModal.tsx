import React, { useState, FormEvent, ChangeEvent } from 'react';
import {
    reelsApi,
    CampusReel,
    REEL_UPLOAD_CONSTRAINTS,
} from '../api/reels.api';

export interface ReelUploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    onUploaded: (reel: CampusReel) => void;
}

function readVideoDuration(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
            const duration = video.duration;
            URL.revokeObjectURL(objectUrl);
            resolve(duration);
        };
        video.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Nu s-au putut citi metadatele videoclipului.'));
        };
        video.src = objectUrl;
    });
}

export function ReelUploadModal({
                                    isOpen,
                                    onClose,
                                    onUploaded,
                                }: ReelUploadModalProps) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
    const [caption, setCaption] = useState('');
    const [validationError, setValidationError] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    if (!isOpen) return null;

    const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
        setValidationError(null);
        const file = e.target.files?.[0] ?? null;
        setSelectedFile(null);
        setDurationSeconds(null);

        if (!file) return;

        if (file.size > REEL_UPLOAD_CONSTRAINTS.maxSizeBytes) {
            setValidationError(
                `Fișierul depășește limita maximă de ${REEL_UPLOAD_CONSTRAINTS.maxSizeMb} MB.`,
            );
            return;
        }

        try {
            const duration = await readVideoDuration(file);
            if (
                duration < REEL_UPLOAD_CONSTRAINTS.minDurationSeconds ||
                duration > REEL_UPLOAD_CONSTRAINTS.maxDurationSeconds
            ) {
                setValidationError(
                    `Durata trebuie să fie între ${REEL_UPLOAD_CONSTRAINTS.minDurationSeconds}s și ${REEL_UPLOAD_CONSTRAINTS.maxDurationSeconds}s (videoclipul are ${Math.round(duration)}s).`,
                );
                return;
            }
            setSelectedFile(file);
            setDurationSeconds(duration);
        } catch (err) {
            setValidationError(
                err instanceof Error ? err.message : 'Fișier video invalid.',
            );
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!selectedFile || isUploading) return;

        setIsUploading(true);
        setValidationError(null);
        try {
            const created = await reelsApi.uploadReel(selectedFile, caption);
            onUploaded(created);
            setSelectedFile(null);
            setDurationSeconds(null);
            setCaption('');
            onClose();
        } catch (err) {
            setValidationError(
                err instanceof Error ? err.message : 'Încărcarea videoclipului a eșuat.',
            );
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Publică un Campus Reel
                        </h2>
                        <p className="text-xs text-slate-500">
                            MP4, MOV sau WebM • maxim {REEL_UPLOAD_CONSTRAINTS.maxDurationSeconds}s și {REEL_UPLOAD_CONSTRAINTS.maxSizeMb} MB
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                        ✕
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    <div>
                        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40">
              <span className="text-xs font-semibold text-indigo-600">
                {selectedFile ? selectedFile.name : 'Selectează un videoclip vertical'}
              </span>
                            <span className="mt-1 text-[11px] text-slate-500">
                {selectedFile && durationSeconds !== null
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB • ${Math.round(durationSeconds)} secunde`
                    : 'Se comprimă automat la 720p MP4 după încărcare'}
              </span>
                            <input
                                type="file"
                                accept={REEL_UPLOAD_CONSTRAINTS.acceptAttribute}
                                onChange={(e) => void handleFileChange(e)}
                                className="hidden"
                            />
                        </label>
                    </div>

                    <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                            <label htmlFor="reel-caption" className="font-medium text-slate-700">
                                Descriere (opțional)
                            </label>
                            <span className="text-slate-400">
                {caption.length}/{REEL_UPLOAD_CONSTRAINTS.maxCaptionLength}
              </span>
                        </div>
                        <textarea
                            id="reel-caption"
                            rows={3}
                            maxLength={REEL_UPLOAD_CONSTRAINTS.maxCaptionLength}
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            placeholder="Spune-le colegilor ce se întâmplă în campus..."
                            className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                        />
                    </div>

                    {validationError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                            {validationError}
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                            Anulează
                        </button>
                        <button
                            type="submit"
                            disabled={!selectedFile || isUploading}
                            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                        >
                            {isUploading ? 'Se încarcă și se comprimă...' : 'Publică Reel'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}