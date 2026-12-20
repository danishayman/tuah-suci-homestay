"use client";

import Image from "next/image";
import { useRef } from "react";
import { PHOTOS } from "@/app/lib/content";
import { CloseIcon, GridIcon } from "./icons";

// Cover, then the four photos that answer "what is it like inside?" first.
const [cover, ...rest] = PHOTOS;
const tiles = rest.slice(0, 4);

export default function PhotoMosaic() {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const open = (index = 0) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        document.documentElement.classList.add("no-scroll");
        // Land on the photo that was tapped.
        requestAnimationFrame(() => {
            dialog.querySelector(`[data-photo="${index}"]`)?.scrollIntoView({ block: "start" });
        });
    };
    const close = () => dialogRef.current?.close();

    return (
        <section aria-label="Gambar rumah" id="gambar" className="mx-auto max-w-6xl sm:px-6 sm:pt-6">
            <div className="relative grid grid-cols-2 gap-1 sm:overflow-hidden sm:rounded-2xl md:grid-cols-4 md:grid-rows-2 md:gap-2">
                <button
                    type="button"
                    onClick={() => open(0)}
                    className="relative col-span-2 h-[250px] cursor-zoom-in overflow-hidden bg-wall sm:h-[340px] md:row-span-2 md:h-auto md:min-h-[440px]"
                    aria-label="Buka galeri gambar"
                >
                    <Image
                        src={cover.src}
                        alt={cover.alt}
                        fill
                        priority
                        sizes="(min-width: 768px) 560px, 100vw"
                        className="object-cover object-[58%_40%] transition-transform duration-700 ease-out-expo motion-safe:hover:scale-[1.03]"
                    />
                </button>
                {tiles.map((photo, i) => (
                    <button
                        key={photo.src}
                        type="button"
                        onClick={() => open(i + 1)}
                        className={`relative h-[92px] cursor-zoom-in overflow-hidden bg-wall sm:h-[150px] md:h-auto ${i >= 2 ? "hidden md:block" : ""}`}
                        aria-label={`Buka gambar: ${photo.alt}`}
                    >
                        <Image
                            src={photo.src}
                            alt=""
                            fill
                            loading="eager"
                            sizes="(min-width: 768px) 280px, 50vw"
                            className={`object-cover transition-transform duration-700 ease-out-expo motion-safe:hover:scale-[1.04] ${photo.height > photo.width ? "object-[50%_72%]" : ""}`}
                        />
                    </button>
                ))}

                <button
                    type="button"
                    onClick={() => open(0)}
                    className="absolute bottom-[calc(92px+1rem)] right-3 flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-ink shadow-[0_4px_14px_-6px_rgba(0,0,0,0.45)] transition-colors hover:bg-wall sm:bottom-[calc(150px+1rem)] md:bottom-4 md:right-4 md:text-sm"
                >
                    <GridIcon className="h-4 w-4" />
                    Tengok semua gambar ({PHOTOS.length})
                </button>
            </div>
            <div className="porch-tiles mt-1 sm:mt-2" aria-hidden="true" />

            <dialog
                ref={dialogRef}
                onClose={() => document.documentElement.classList.remove("no-scroll")}
                aria-label="Semua gambar Tuah Suci Homestay"
                className="m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 backdrop:bg-ink/60"
            >
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-3 sm:px-6">
                    <p className="font-playfair text-lg font-extrabold text-ink">Semua gambar</p>
                    <button
                        type="button"
                        onClick={close}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-wall"
                        aria-label="Tutup galeri"
                    >
                        <CloseIcon className="h-6 w-6" />
                    </button>
                </div>
                <ul className="mx-auto grid max-w-4xl grid-cols-1 gap-6 px-4 py-6 sm:grid-cols-2 sm:px-6">
                    {PHOTOS.map((photo, i) => (
                        <li
                            key={photo.src}
                            data-photo={i}
                            className={`scroll-mt-20 ${photo.width > photo.height ? "sm:col-span-2" : ""}`}
                        >
                            <figure>
                                <Image
                                    src={photo.src}
                                    alt={photo.alt}
                                    width={photo.width}
                                    height={photo.height}
                                    sizes="(min-width: 640px) 896px, 100vw"
                                    className="w-full rounded-xl bg-wall"
                                />
                                <figcaption className="mt-2 text-sm font-medium text-ink-muted">{photo.alt}</figcaption>
                            </figure>
                        </li>
                    ))}
                </ul>
            </dialog>
        </section>
    );
}
