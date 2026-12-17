"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { attachmentLink } from "./actions";

const imageTypes = ["image/jpeg", "image/png"];

export function AttachmentViewer({
  id,
  locale,
  name,
  mime,
  size,
  labels,
}: {
  id: string;
  locale: Locale;
  name: string;
  mime: string | null;
  size: string | null;
  labels: Dictionary["leave"]["attachment"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isImage = mime !== null && imageTypes.includes(mime);

  function view() {
    setError(null);
    const tab = isImage ? null : window.open("", "_blank");
    startTransition(async () => {
      const link = await attachmentLink(locale, id);
      if (link.error !== null) {
        tab?.close();
        setError(link.error);
        return;
      }
      if (isImage) {
        setImage(link.url);
        dialog.current?.showModal();
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = link.url;
      } else {
        window.location.assign(link.url);
      }
    });
  }

  return (
    <div className="space-y-1">
      <p className="max-w-56 truncate text-xs text-slate-700" title={name}>
        {name}
      </p>
      <div className="flex items-center gap-2">
        {size && <span className="text-xs text-slate-500 tabular-nums">{size}</span>}
        <button
          type="button"
          onClick={view}
          disabled={pending}
          className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          {pending ? labels.opening : labels.view}
        </button>
      </div>
      {error && (
        <p role="alert" className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        onClose={() => setImage(null)}
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <p className="truncate text-sm font-semibold">{name}</p>
          <div className="flex shrink-0 items-center gap-2">
            {image && (
              <a
                href={image}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-link hover:text-link-hover"
              >
                {labels.openTab}
              </a>
            )}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {labels.close}
            </button>
          </div>
        </div>
        <div className="flex justify-center bg-slate-50 p-4">
          {image && (
            <Image
              src={image}
              alt={name}
              width={1600}
              height={1200}
              unoptimized
              className="h-auto max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
