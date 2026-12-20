"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { HomeSectionLabels, Video } from "@/lib/content/types";
import { mediaUrl } from "@/lib/content/media";
import { ANALYTICS_EVENTS } from "@/lib/analytics/event-types";
import { trackAnalyticsEvent } from "@/lib/analytics/track-client";

function youtubeId(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.replace("/", "") || null;
    }
    const fromQuery = parsed.searchParams.get("v");
    if (fromQuery) return fromQuery;
    const embed = parsed.pathname.match(/\/embed\/([^/]+)/);
    return embed?.[1] ?? null;
  } catch {
    return null;
  }
}

function embedSrc(id: string, origin: string) {
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  if (origin) params.set("origin", origin);
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

type Props = {
  videos: Video[];
  labels: Pick<HomeSectionLabels, "videos_kicker" | "videos_title">;
};

export default function V2Videos({ videos, labels }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open !== null ? videos[open] : null;
  const id = current ? youtubeId(current.youtube_url) : null;
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    if (open === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  if (!videos.length) return null;

  return (
    <section id="demos" className="v2-section">
      <header className="v2-section-head">
        {labels.videos_kicker.trim() ? (
          <p className="v2-kicker">{labels.videos_kicker}</p>
        ) : null}
        <h2>{labels.videos_title}</h2>
      </header>

      <div className="v2-videos-grid">
        {videos.map((video, index) => (
          <button
            key={video.id}
            type="button"
            className="v2-video-card"
            onClick={() => {
              setOpen(index);
              void trackAnalyticsEvent(ANALYTICS_EVENTS.VIDEO_PLAY, {
                label: video.title,
                metadata: {
                  placement: "v2-videos",
                  youtube_url: video.youtube_url,
                },
              });
            }}
          >
            <Image
              src={mediaUrl(video.thumb_path)}
              alt=""
              fill
              sizes="(max-width: 720px) 100vw, 33vw"
            />
            <span className="v2-video-play" aria-hidden="true" />
            <span className="v2-video-card-meta">
              <strong>{video.title}</strong>
            </span>
          </button>
        ))}
      </div>

      {open !== null && id ? (
        <div
          className="v2-video-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={current?.title ?? "Video"}
        >
          <button
            type="button"
            className="v2-video-lightbox-close"
            onClick={close}
          >
            Close
          </button>
          <div className="v2-video-lightbox-frame">
            <iframe
              src={embedSrc(id, origin || "https://www.windoorquote.com")}
              title={current?.title ?? "Video"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
