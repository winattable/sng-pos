import React, { useMemo, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Search, Upload, X } from 'lucide-react';
import {
  CLOTHING_IMAGE_CATEGORIES,
  CLOTHING_PRESET_IMAGES,
  clothingImageUrl,
  compressImageFile,
} from '../data/clothingLibrary';

interface ClothingImagePickerProps {
  open: boolean;
  value?: string;
  title?: string;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export const ClothingImagePicker: React.FC<ClothingImagePickerProps> = ({
  open,
  value,
  title = 'Choose Clothing Photo',
  onSelect,
  onClose,
}) => {
  const [cat, setCat] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CLOTHING_PRESET_IMAGES.filter((img) => {
      if (cat !== 'All' && img.category !== cat) return false;
      if (!q) return true;
      return (
        img.label.toLowerCase().includes(q) ||
        img.category.toLowerCase().includes(q) ||
        img.keywords.some((k) => k.includes(q))
      );
    });
  }, [cat, search]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please pick a PNG, JPG, or WebP image.');
      return;
    }
    try {
      setUploading(true);
      const dataUrl = await compressImageFile(file, 480, 0.8);
      onSelect(dataUrl);
      onClose();
    } catch {
      setError('Could not process that image. Please try another file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] max-h-[90vh] flex flex-col rounded-t-[24px] sm:rounded-[24px] bg-[var(--sng-surface)] border border-[var(--sng-border)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--sng-border)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-bold flex items-center gap-2">
              <ImageIcon size={18} className="text-[var(--sng-primary)]" />
              {title}
            </h3>
            <p className="text-[12px] text-[var(--sng-text-secondary)]">
              28 pre-downloaded Indian clothing photos (works offline) — or upload your own
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full hover:bg-[var(--sng-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Upload Your Own Bar */}
        <div className="px-5 py-3 bg-[var(--sng-bg)] border-b border-[var(--sng-border)] flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="min-h-[42px] px-4 rounded-full bg-[var(--sng-primary)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Upload size={15} /> {uploading ? 'Uploading…' : 'Upload My Photo'}
          </button>
          <input
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Or paste image URL (https://…)"
            className="flex-1 min-w-[180px] min-h-[42px] rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] px-3.5 text-[13px] outline-none focus:border-[var(--sng-primary)]"
          />
          {customUrl.trim() && (
            <button
              type="button"
              onClick={() => {
                onSelect(customUrl.trim());
                setCustomUrl('');
                onClose();
              }}
              className="min-h-[42px] px-4 rounded-full border border-[var(--sng-primary)] text-[var(--sng-primary)] text-[13px] font-bold cursor-pointer"
            >
              Use URL
            </button>
          )}
        </div>

        {error && (
          <div className="mx-5 mt-3 rounded-xl bg-[var(--sng-danger-soft)] text-[var(--sng-danger)] px-3.5 py-2 text-[12.5px] font-semibold">
            {error}
          </div>
        )}

        {/* Search & Category Pills */}
        <div className="px-5 pt-3 space-y-2.5">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sng-text-secondary)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saree, kurti, lehenga, shirt, jeans, blazer, shoes…"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13px] outline-none focus:border-[var(--sng-primary)]"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 sng-no-scrollbar">
            {CLOTHING_IMAGE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 min-h-[34px] px-3 rounded-full text-[12px] font-semibold border cursor-pointer ${
                  cat === c
                    ? 'bg-[var(--sng-primary)] text-white border-[var(--sng-primary)]'
                    : 'bg-[var(--sng-surface)] border-[var(--sng-border)] text-[var(--sng-text-secondary)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Image Grid */}
        <div className="flex-1 overflow-y-auto p-5 pt-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((img) => {
              const url = clothingImageUrl(img.file);
              const selected = value === url || value?.endsWith(`/${img.file}`);
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    onSelect(url);
                    onClose();
                  }}
                  className={`group relative rounded-2xl border-2 overflow-hidden text-left bg-white transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--sng-primary)] ring-2 ring-[var(--sng-primary)]/20'
                      : 'border-[var(--sng-border)] hover:border-[var(--sng-primary)]/60'
                  }`}
                >
                  <div className="aspect-square w-full bg-[#F8FAFC] overflow-hidden">
                    <img
                      src={url}
                      alt={img.label}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="p-2 bg-[var(--sng-surface)]">
                    <div className="text-[12px] font-bold leading-snug line-clamp-2 text-[var(--sng-text-primary)]">
                      {img.label}
                    </div>
                    <div className="text-[10.5px] text-[var(--sng-text-secondary)] mt-0.5">{img.category}</div>
                  </div>
                  {selected && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[var(--sng-primary)] text-white flex items-center justify-center shadow">
                      <Check size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
