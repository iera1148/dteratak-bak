"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Trash2, Star, X, ImagePlus } from "lucide-react";
import { tf } from "@/lib/i18n";

export default function PhotoManager({
  propertyId, images, lang,
}: {
  propertyId: string;
  images: { id: string; storagePath: string; isCover: boolean; displayOrder: number }[];
  lang: "bm" | "en";
}) {
  const MAX_PHOTOS = 30;
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);

  const url = (p: string) => `/api/files/property-images?path=${encodeURIComponent(p)}&v=${Date.now()}`;

  async function upload() {
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.set("propertyId", propertyId);
    files.forEach((f) => form.append("files", f));
    const res = await fetch("/api/properties/images", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) {
      const map: Record<string, string> = {
        MAX_IMAGES: L(`Maksimum ${MAX_PHOTOS} gambar setiap properti.`, `Maximum ${MAX_PHOTOS} photos per property.`),
        INVALID_FILE_TYPE: L("Format fail tidak disokong (JPG/PNG/WEBP).", "Unsupported file format (JPG/PNG/WEBP)."),
        FILE_TOO_LARGE: L("Fail melebihi 5MB.", "File exceeds 5MB."),
      };
      setError(map[data.error] || L("Ralat berlaku.", "An error occurred."));
      return;
    }
    setFiles([]);
    router.refresh();
  }

  async function act(imageId: string, action: string) {
    await fetch("/api/properties/images", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId, imageId, action }),
    });
    router.refresh();
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[#123D32]">{L("Urus Gambar", "Manage Photos")}</h3>
        <span className="badge bg-gray-100 text-gray-600">{tf("photos_counter" as any, lang, { n: images.length })}</span>
      </div>

      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {images.map((img) => (
            <div key={img.id} className="group relative overflow-hidden rounded-lg border border-gray-200">
              <img src={url(img.storagePath)} alt="" className="h-28 w-full object-cover" />
              {img.isCover && (
                <span className="absolute left-1.5 top-1.5 rounded-full bg-[#C5A46D] px-2 py-0.5 text-xs font-bold text-white">
                  {L("Kulit", "Cover")}
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/50 p-1 opacity-0 transition group-hover:opacity-100">
                {!img.isCover && (
                  <button title={L("Jadikan kulit hadapan", "Set as cover")} onClick={() => act(img.id, "SET_COVER")} className="rounded p-1 text-white hover:bg-white/20">
                    <Star size={14} />
                  </button>
                )}
                <button title={L("Buang", "Remove")} onClick={() => act(img.id, "DELETE")} className="rounded p-1 text-white hover:bg-white/20">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {images.length < MAX_PHOTOS && (
        <div className="mt-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#87A98C] bg-[#E8F4EC]/50 p-6 text-sm text-gray-500 hover:bg-[#E8F4EC]">
            <ImagePlus size={24} className="text-[#145C43]" />
            {L("Pilih gambar (JPG/PNG/WEBP, maks 5MB setiap satu)", "Select photos (JPG/PNG/WEBP, max 5MB each)")}
            <input type="file" accept=".jpg,.jpeg,.png,.webp" multiple className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, MAX_PHOTOS - images.length))} />
          </label>
          {files.length > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-sm text-gray-600">{files.length} {L("fail dipilih", "file(s) selected")}</span>
              <button onClick={upload} disabled={uploading} className="btn-primary !py-2">
                <Upload size={15} /> {uploading ? L("Sedang memuat naik...", "Uploading...") : L("Muat Naik", "Upload")}
              </button>
              <button onClick={() => setFiles([])} className="text-sm text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
          )}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
