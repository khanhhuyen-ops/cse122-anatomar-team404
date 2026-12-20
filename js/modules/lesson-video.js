import { safeUrl } from './role-content.js';
import { esc } from './role-ui.js';

const bundledVideos = new URL('../../assets/animations/', import.meta.url);

export function isLessonVideo(entry) {
  return ['video', 'animation'].includes(entry?.kind) && /\.(mp4|webm|og[gv])(?:[?#]|$)/i.test(entry.url);
}

export function lessonVideo(entry) {
  const poster = entry.poster ? ` poster="${esc(entry.poster)}"` : '';
  return `<figure class="lesson-motion">
    <video class="lesson-video" data-lesson-video controls playsinline preload="none" src="${esc(entry.url)}"${poster} aria-label="${esc(entry.title || entry.altText)}">
      Trình duyệt không hỗ trợ phát video.
    </video>
    <p data-video-error role="status" hidden>Không tải được video. Bạn vẫn có thể đọc mô tả và mở nguồn.</p>
    ${entry.altText ? `<figcaption>${esc(entry.altText)}</figcaption>` : ''}
  </figure>`;
}

export function resourceCredit(entry) {
  const source = safeUrl(entry.sourceUrl);
  const licenseUrl = safeUrl(entry.licenseUrl);
  const externalLink = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const license = licenseUrl ? externalLink(licenseUrl, entry.license) : esc(entry.license);
  const credit = [esc(entry.author), license, esc(entry.changes), source && externalLink(source, 'Nguồn')];
  return `<p class="media-credit">${credit.filter(Boolean).join(' · ')}</p>`;
}

const isSeekable = (video) => video.seekable.length > 0 && video.seekable.end(0) > 0;

async function restoreLocalSeeking(video) {
  if (isSeekable(video)) return;
  const source = new URL(video.currentSrc);
  if (source.origin !== bundledVideos.origin || !source.pathname.startsWith(bundledVideos.pathname)) return;

  try {
    // The plain Python demo server cannot serve byte-range requests.
    const response = await fetch(source);
    if (!response.ok) return;
    const file = await response.blob();
    const completeVideo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    if (!video.isConnected || video.currentSrc !== source.href || isSeekable(video)) return;

    const position = video.currentTime;
    const resume = !video.paused;
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = position;
      if (resume && !document.hidden) video.play().catch(() => {});
    }, { once: true });
    video.preload = 'metadata';
    video.src = completeVideo;
  } catch {
    // Keep native stream playback available if the complete copy cannot load.
  }
}

export function bindLessonVideos(root) {
  root.querySelectorAll('[data-lesson-video]').forEach((video) => {
    const showError = () => {
      video.hidden = true;
      video.parentElement.querySelector('[data-video-error]').hidden = false;
    };
    video.addEventListener('error', showError, { once: true });
    video.addEventListener('loadedmetadata', () => restoreLocalSeeking(video), { once: true });
    if (video.error) showError();
  });
}

function pauseLessonVideos() {
  document.querySelectorAll('[data-lesson-video]').forEach((video) => video.pause());
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseLessonVideos();
});
window.addEventListener('pagehide', pauseLessonVideos);
