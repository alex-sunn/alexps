import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Expand, Pause, Play, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ProjectMediaItem } from '../types/portfolio';

interface ProjectMediaGalleryProps {
  media: readonly ProjectMediaItem[];
  projectTitle: string;
}

function formatSlideCount(index: number, total: number): string {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

function cycleIndex(current: number, total: number, delta: -1 | 1): number {
  if (total <= 0) return 0;
  return (current + delta + total) % total;
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getVideoMimeType(src: string): string {
  return src.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'video/webm';
}

export function ProjectMediaGallery({ media, projectTitle }: ProjectMediaGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion);

  const safeIndex = activeIndex < media.length ? activeIndex : 0;
  const activeItem = media[safeIndex];

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    handleChange();

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const preview = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [zoomed, setZoomed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const viewer = dialog.current!;
    viewer.showModal();
    viewer.querySelector<HTMLButtonElement>('.media-lightbox-close')?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      viewer.close();
      document.body.style.overflow = overflow;
      opener.current?.focus({ preventScroll: true });
    };
  }, [isLightboxOpen]);

  useEffect(() => {
    const video = preview.current;
    if (!video) return;
    if (paused || isLightboxOpen) video.pause();
    else void video.play().catch((error) => {
      if (error.name !== 'AbortError') setPaused(true);
    });
  }, [paused, isLightboxOpen, activeItem, prefersReducedMotion]);

  if (!activeItem) return null;

  const showSlide = (index: number) => {
    setZoomed(false);
    setActiveIndex(index);
  };
  const stepSlide = (delta: -1 | 1) => showSlide(cycleIndex(safeIndex, media.length, delta));
  const close = () => {
    if (player.current && preview.current) preview.current.currentTime = player.current.currentTime;
    setZoomed(false);
    setIsLightboxOpen(false);
  };

  // Preserve vertical scrolling, pinch zoom and native video controls.
  const swipe = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      swiped.current = false;
      const controls = event.target instanceof HTMLVideoElement && event.target.controls &&
        event.clientY > event.target.getBoundingClientRect().bottom - 56;
      if (!event.isPrimary || media.length < 2 || zoomed || controls || event.button !== 0) {
        gesture.current = null;
        return;
      }
      gesture.current = { x: event.clientX, y: event.clientY };
    },
    onPointerCancel() { gesture.current = null; },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!gesture.current) return;
      const dx = event.clientX - gesture.current.x;
      const dy = event.clientY - gesture.current.y;
      gesture.current = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
        swiped.current = true;
        stepSlide(dx > 0 ? -1 : 1);
      }
    },
  };

  const slideLabel = formatSlideCount(safeIndex, media.length);
  const kindLabel = activeItem.type === 'video' ? 'Motion demo' : 'Screenshot';
  const showReducedFallback = activeItem.type === 'video' && prefersReducedMotion;
  const hasImages = media.some((item) => item.type === 'image');

  return (
    <>
      <figure
        className="project-gallery"
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || media.length < 2) return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            stepSlide(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}
        aria-label={
          hasImages ? `${projectTitle} walkthrough and screenshots` : `${projectTitle} motion demo`
        }
      >
        <div className="project-media-stage" {...swipe}>
          <button
            type="button"
            className="project-media-zoom-btn"
            ref={opener}
            onClick={(event) => {
              if (!swiped.current || !event.detail) setIsLightboxOpen(true);
            }}
            aria-haspopup="dialog"
            aria-label={`Inspect ${activeItem.label} full screen`}
          >
            {activeItem.type === 'video' && !showReducedFallback ? (
              <video
                key={activeItem.src}
                className="project-media-video"
                ref={preview}
                autoPlay={!paused && !isLightboxOpen}
                onTimeUpdate={({ currentTarget }) => {
                  if (progress.current && currentTarget.duration) {
                    progress.current.style.transform = `scaleX(${currentTarget.currentTime / currentTarget.duration})`;
                  }
                }}
                muted
                loop
                playsInline
                preload="auto"
                poster={activeItem.poster}
                aria-label={activeItem.alt}
              >
                <source src={activeItem.src} type={getVideoMimeType(activeItem.src)} />
              </video>
            ) : (
              <img
                src={showReducedFallback ? (activeItem.poster ?? activeItem.src) : activeItem.src}
                alt={activeItem.alt}
                className="project-media-img"
                key={activeItem.src}
                draggable={false}
                loading="eager"
              />
            )}
            {activeItem.type === 'video' && !showReducedFallback &&
              <span ref={progress} className="video-progress" aria-hidden="true" />}
            <span className="project-media-zoom-hint" aria-hidden="true">
              <Expand size={14} />
              <span>Expand</span>
            </span>
          </button>
          {activeItem.type === 'video' && !showReducedFallback && (
            <button
              className="preview-playback"
              type="button"
              aria-label={paused ? 'Play demo' : 'Pause demo'}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
        </div>

        <figcaption className="project-media-bar">
          <div className="project-media-meta" aria-live="polite">
            <span className="project-media-kind">{kindLabel}</span>
            <span className="project-media-caption">{activeItem.caption}</span>
          </div>

          {media.length > 1 && (
            <div className="pager-controls project-media-pager">
              <button
                type="button"
                className="pager-btn"
                onClick={() => stepSlide(-1)}
                aria-label="Previous media"
                title="Previous slide"
              >
                <ChevronLeft size={17} />
              </button>
              <span className="num" aria-label={`Slide ${safeIndex + 1} of ${media.length}`}>
                {slideLabel}
              </span>
              <button
                type="button"
                className="pager-btn"
                onClick={() => stepSlide(1)}
                aria-label="Next media"
                title="Next slide"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </figcaption>

        {media.length > 1 && (
          <div className="project-media-thumbs" role="group" aria-label="Media slides">
            {media.map((item, idx) => {
              const isActive = idx === safeIndex;
              const thumbSrc = item.poster ?? item.src;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`project-media-thumb ${isActive ? 'active' : ''}`}
                  onClick={() => showSlide(idx)}
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={`${item.label} (${item.type === 'video' ? 'video' : 'screenshot'})`}
                >
                  <span className="project-thumb-frame">
                    <img src={thumbSrc} alt="" loading="lazy" />
                    {item.type === 'video' && (
                      <span className="project-thumb-play" aria-hidden="true">
                        <Play size={10} />
                      </span>
                    )}
                  </span>
                  <span className="project-thumb-label">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </figure>

      {isLightboxOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <dialog
            ref={dialog}
            className="media-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${projectTitle} media viewer`}
            onCancel={(event) => { event.preventDefault(); close(); }}
            onClick={close}
            onKeyDown={(event) => {
              if (event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLVideoElement) return;
              if (event.key === 'Escape') {
                event.preventDefault();
                close();
              }
              if (!zoomed && media.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                event.preventDefault();
                stepSlide(event.key === 'ArrowLeft' ? -1 : 1);
              }
            }}
          >
            <div className="media-lightbox-dialog" onClick={(event) => event.stopPropagation()}>
              <div className="media-lightbox-head">
                <div className="media-lightbox-title-wrap" aria-live="polite">
                  <span className="project-media-kind">{kindLabel}</span>
                  <span className="media-lightbox-title">
                    {projectTitle} / {activeItem.label}
                  </span>
                </div>

                <div className="media-lightbox-actions">
                  {media.length > 1 && (
                    <div className="pager-controls">
                      <button
                        type="button"
                        className="pager-btn"
                        onClick={() => stepSlide(-1)}
                        aria-label="Previous slide in viewer"
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <span className="num">{slideLabel}</span>
                      <button
                        type="button"
                        className="pager-btn"
                        onClick={() => stepSlide(1)}
                        aria-label="Next slide in viewer"
                      >
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className="media-lightbox-close"
                    onClick={close}
                    aria-label="Close full-screen viewer"
                  >
                    <X size={14} aria-hidden="true" />
                    <span>Close (Esc)</span>
                  </button>
                </div>
              </div>

              <div className="media-lightbox-body" {...swipe}>
                {activeItem.type === 'video' ? (
                  <video
                    key={activeItem.src}
                    className="media-lightbox-video"
                    ref={player}
                    onLoadedMetadata={(event) => {
                      if (preview.current) event.currentTarget.currentTime = preview.current.currentTime;
                    }}
                    controls
                    autoPlay={!prefersReducedMotion}
                    muted
                    loop
                    playsInline
                    poster={activeItem.poster}
                    aria-label={activeItem.alt}
                  >
                    <source src={activeItem.src} type={getVideoMimeType(activeItem.src)} />
                  </video>
                ) : (
                  <div className={zoomed ? 'zoom-window enlarged' : 'zoom-window'}>
                    <button
                      type="button"
                      aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                      onClick={(event) => {
                        if (!swiped.current || !event.detail) setZoomed(!zoomed);
                      }}
                    >
                      <img key={activeItem.src} draggable={false} src={activeItem.src} alt={activeItem.alt} className="media-lightbox-img" />
                      <span className="image-zoom-icon">{zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}</span>
                    </button>
                  </div>
                )}
              </div>

              <p className="media-lightbox-caption">{activeItem.caption}</p>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
