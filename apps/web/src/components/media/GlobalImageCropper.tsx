'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCw, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getCsrfToken } from '../../lib/api';

type AspectPreset = { id: string; label: string; ratio: number | null };

const ASPECT_PRESETS: AspectPreset[] = [
  { id: '1:1', label: '1:1 Profile', ratio: 1 },
  { id: '3:4', label: '3:4 Student ID', ratio: 3 / 4 },
  { id: '4:3', label: '4:3 Campus', ratio: 4 / 3 },
  { id: '16:9', label: '16:9 Banner', ratio: 16 / 9 },
  { id: 'free', label: 'Free Ratio', ratio: null },
];

export function GlobalImageCropper({
  entityType,
  entityId,
  defaultAspect = '1:1',
  circularPreview = true,
  allowCloudinary = false,
  onUploaded,
}: {
  entityType: string;
  entityId: string;
  defaultAspect?: string;
  circularPreview?: boolean;
  allowCloudinary?: boolean;
  onUploaded?: (asset: { id: string; webpBytes: number; originalBytes: number }) => void;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<string>(defaultAspect);
  const [zoom, setZoom] = useState(1);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [altText, setAltText] = useState('');
  const [description, setDescription] = useState('');
  const [caption, setCaption] = useState('');
  const [isDecorative, setIsDecorative] = useState(false);
  const [targetProvider, setTargetProvider] = useState<'PRIVATE_VAULT' | 'CLOUDINARY_PUBLIC'>('PRIVATE_VAULT');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const draggingRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      drawCanvas();
    };
    img.src = imageUrl;
  });

  function drawCanvas() {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const preset = ASPECT_PRESETS.find((p) => p.id === aspect);
    const outW = 360;
    const outH = preset?.ratio ? Math.round(outW / preset.ratio) : 280;
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, outW, outH);
    ctx.save();
    ctx.translate(outW / 2 + offsetX, outH / 2 + offsetY);
    ctx.rotate((rotateDeg * Math.PI) / 180);
    const baseScale = Math.max(outW / img.width, outH / img.height) * zoom;
    ctx.drawImage(img, (-img.width * baseScale) / 2, (-img.height * baseScale) / 2, img.width * baseScale, img.height * baseScale);
    ctx.restore();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(null);
    setSuccess(null);
    const url = URL.createObjectURL(f);
    setImageUrl(url);
    setZoom(1);
    setRotateDeg(0);
    setOffsetX(0);
    setOffsetY(0);
  }

  function resetCrop() {
    setZoom(1);
    setRotateDeg(0);
    setOffsetX(0);
    setOffsetY(0);
  }

  async function confirmAndUpload() {
    const canvas = canvasRef.current;
    if (!canvas || !imgRef.current) return;
    if (!isDecorative && !altText.trim()) {
      setError('Provide Alt Text for screen readers or mark this image as decorative.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
      if (!blob) throw new Error('Could not prepare cropped image.');

      const fd = new FormData();
      fd.append('file', blob, 'cropped.png');
      fd.append('entityType', entityType);
      fd.append('entityId', entityId);
      fd.append('targetProvider', targetProvider);
      fd.append('altText', isDecorative ? '' : altText.trim());
      fd.append('description', description.trim());
      fd.append('caption', caption.trim());
      fd.append('isDecorative', String(isDecorative));

      const csrf = getCsrfToken();
      const res = await fetch('/api/v1/media-docs/upload-image', {
        method: 'POST',
        credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Upload failed (${res.status})`);
      }
      const asset = await res.json();
      setSuccess(`Converted to WebP cleanly (${Math.round(asset.webpBytes / 1024)} KB, EXIF stripped).`);
      onUploaded?.(asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 rounded-[10px] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text">Global Accessible Image Cropper &amp; WebP Optimizer</h3>
          <p className="text-xs text-muted">Keyboard &amp; pointer cropper, EXIF stripped on server, converted cleanly to WebP.</p>
        </div>
        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-3.5 py-2 text-xs font-semibold text-white">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Choose Photo (JPG / PNG / WebP)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="sr-only" />
        </label>
      </div>

      {imageUrl && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAspect(p.id)}
                  className={`rounded-[10px] border px-2.5 py-1 text-xs font-semibold ${
                    aspect === p.id ? 'border-primary bg-selected text-primary' : 'border-border bg-bg text-muted'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="relative overflow-hidden rounded-[10px] border border-border bg-bg p-2">
              <canvas
                ref={canvasRef}
                aria-label="Interactive image crop preview"
                onMouseDown={(e) => {
                  draggingRef.current = { x: e.clientX - offsetX, y: e.clientY - offsetY };
                }}
                onMouseMove={(e) => {
                  if (!draggingRef.current) return;
                  setOffsetX(e.clientX - draggingRef.current.x);
                  setOffsetY(e.clientY - draggingRef.current.y);
                }}
                onMouseUp={() => {
                  draggingRef.current = null;
                }}
                onMouseLeave={() => {
                  draggingRef.current = null;
                }}
                className={`mx-auto cursor-move border border-border ${
                  circularPreview && aspect === '1:1' ? 'rounded-full' : 'rounded-[10px]'
                }`}
              />
            </div>

            {/* Keyboard-accessible pan, zoom & rotate alternatives */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Keyboard crop adjustments">
              <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ZoomOut className="h-4 w-4" /></button>
              <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ZoomIn className="h-4 w-4" /></button>
              <button type="button" aria-label="Rotate 90 degrees" onClick={() => setRotateDeg((d) => (d + 90) % 360)} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><RotateCw className="h-4 w-4" /></button>
              <button type="button" aria-label="Pan left" onClick={() => setOffsetX((x) => x - 12)} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ArrowLeft className="h-4 w-4" /></button>
              <button type="button" aria-label="Pan right" onClick={() => setOffsetX((x) => x + 12)} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ArrowRight className="h-4 w-4" /></button>
              <button type="button" aria-label="Pan up" onClick={() => setOffsetY((y) => y - 12)} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Pan down" onClick={() => setOffsetY((y) => y + 12)} className="rounded-[10px] border border-border bg-bg p-2 text-text hover:bg-hover"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={resetCrop} className="rounded-[10px] border border-border bg-bg px-3 py-2 text-xs font-medium text-muted hover:text-text">Reset</button>
              <button type="button" aria-label="Cancel crop" onClick={() => setImageUrl(null)} className="rounded-[10px] border border-border bg-bg p-2 text-danger hover:bg-hover"><X className="h-4 w-4" /></button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium text-text">
              <input type="checkbox" checked={isDecorative} onChange={(e) => setIsDecorative(e.target.checked)} className="h-4 w-4 accent-primary" />
              <span>Mark as purely decorative image (empty alt text for screen readers)</span>
            </label>
            {!isDecorative && (
              <div>
                <label htmlFor="crop-alt" className="block text-xs font-medium text-text">
                  Alternative Text (Required for NVDA / VoiceOver)
                </label>
                <input
                  id="crop-alt"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="e.g., Profile portrait of Dr. Meenakshi S"
                  className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text"
                />
              </div>
            )}
            <div>
              <label htmlFor="crop-desc" className="block text-xs font-medium text-text">Long Description / Caption (Optional)</label>
              <input
                id="crop-desc"
                value={description}
                onChange={(e) => { setDescription(e.target.value); setCaption(e.target.value); }}
                placeholder="Context description"
                className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text"
              />
            </div>

            {allowCloudinary && (
              <div>
                <label htmlFor="crop-provider" className="block text-xs font-medium text-text">Storage Destination</label>
                <select
                  id="crop-provider"
                  value={targetProvider}
                  onChange={(e) => setTargetProvider(e.target.value as 'PRIVATE_VAULT' | 'CLOUDINARY_PUBLIC')}
                  className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text"
                >
                  <option value="PRIVATE_VAULT">Private On-Campus Vault (Recommended)</option>
                  <option value="CLOUDINARY_PUBLIC">Cloudinary Public Image CDN (Approved Public Media Only)</option>
                </select>
              </div>
            )}

            {error && <div role="alert" className="rounded-[10px] border border-danger/30 bg-red-50 px-3 py-2 text-xs text-danger">{error}</div>}
            {success && <div role="status" className="rounded-[10px] border border-success/30 bg-green-50 px-3 py-2 text-xs text-success">{success}</div>}

            <button
              type="button"
              disabled={saving}
              onClick={confirmAndUpload}
              className="min-h-[42px] w-full rounded-[10px] bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? 'Optimizing WebP & Saving...' : 'Confirm Crop & Upload WebP'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
