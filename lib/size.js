export const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

// tbr is in kilobits per second
const bytesOf = (f, duration) =>
  f.filesize ||
  f.filesize_approx ||
  (f.tbr && duration ? f.tbr * 125 * duration : 0);

export function estimate(info, quality) {
  const { duration, formats = [] } = info;
  if (quality === "MP3" || quality === "M4A")
    return duration ? duration * 130 * 125 : 0;
  const limit = quality === "Best" ? Infinity : parseInt(quality, 10);
  const side = (f) => Math.min(f.width || f.height, f.height || f.width) || 0;
  const videos = formats.filter((f) => f.vcodec !== "none" && side(f));
  if (!videos.length) return bytesOf(info, duration);
  const under = videos.filter((f) => side(f) <= limit);
  const target = under.length
    ? Math.max(...under.map(side))
    : Math.min(...videos.map(side));
  // yt-dlp lists formats from worst to best
  const video = videos.filter((f) => side(f) === target).pop();
  const videoBytes = bytesOf(video, duration);
  if (video.acodec !== "none") return videoBytes;
  const audio = formats
    .filter((f) => f.vcodec === "none" && f.acodec !== "none")
    .pop();
  return videoBytes ? videoBytes + (audio ? bytesOf(audio, duration) : 0) : 0;
}

// Reads lines like "[download]  45.2% of ~ 10.00MiB at ..."
export function amount(line, percent) {
  const m = line.match(/of\s+~?\s*([\d.]+)(K|M|G)iB/);
  if (!m || percent < 0) return "";
  const total = Number(m[1]) * 1024 ** { K: 1, M: 2, G: 3 }[m[2]];
  return `${mb((total * percent) / 100)} of ${mb(total)}`;
}
