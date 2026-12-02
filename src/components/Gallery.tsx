"use client";

import { useState } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

export default function Gallery({ images, propertyName }: { images: { storagePath: string; captionEn?: string | null; captionBm?: string | null; isCover: boolean }[]; propertyName: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  const url = (p: string) => `/api/files/property-images?path=${encodeURIComponent(p)}`;
  const cover = images.find((i) => i.isCover) || images[0];
  const rest = images.filter((i) => i !== cover).slice(0, 4);

  if (images.length === 0) {
    return <div className="flex h-72 items-center justify-center rounded-2xl bg-[#E8F4EC] text-[#87A98C]">No photos</div>;
  }

  return (
    <>
      <div className="grid gap-2 md:grid-cols-[2fr_1fr]">
        <button onClick={() => { setIndex(0); setOpen(true); }} className="relative h-72 overflow-hidden rounded-2xl md:h-96">
          <img src={url(cover.storagePath)} alt={propertyName} className="h-full w-full object-cover" />
        </button>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-2">
          {rest.map((img, i) => (
            <button key={i} onClick={() => { setIndex(images.indexOf(img)); setOpen(true); }} className="relative h-[140px] overflow-hidden rounded-2xl md:h-[186px]">
              <img src={url(img.storagePath)} alt="" className="h-full w-full object-cover" />
              {i === 3 && images.length > 5 && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-bold text-white">+{images.length - 5}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setOpen(false)}>
          <button className="absolute right-6 top-6 text-white" onClick={() => setOpen(false)}><X size={28} /></button>
          <button className="absolute left-4 text-white" onClick={(e) => { e.stopPropagation(); setIndex((index - 1 + images.length) % images.length); }}><ChevronLeft size={36} /></button>
          <div className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img src={url(images[index].storagePath)} alt="" className="max-h-[80vh] w-auto rounded-lg object-contain" />
            <p className="mt-2 text-center text-sm text-white/80">{index + 1} / {images.length}</p>
          </div>
          <button className="absolute right-4 text-white" onClick={(e) => { e.stopPropagation(); setIndex((index + 1) % images.length); }}><ChevronRight size={36} /></button>
        </div>
      )}
    </>
  );
}
