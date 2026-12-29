// First match wins. Only say what the error text actually tells us.
const RULES = [
  [
    /DRM[ -]?protect|is DRM|use DRM/i,
    "DRM protected. This video cannot be downloaded.",
  ],
  [/private video|video is private/i, "This video is private."],
  [
    /confirm your age|age[- ]restricted/i,
    "Age-restricted. Sign-in is required, which VidWharf does not support.",
  ],
  [/not a bot/i, "The site is asking for human verification. Try again later."],
  [
    /not (made this video )?available (in|from) your (country|location)|geo[- ]?restrict/i,
    "This video is not available in your country.",
  ],
  [
    /login required|log ?in (to|for)|sign ?in to|members[- ]only|--cookies/i,
    "Sign-in required. VidWharf cannot access this video.",
  ],
  [
    /video unavailable|has been removed|no longer available|HTTP Error (404|410)/i,
    "Video not available.",
  ],
  [/unsupported url/i, "This link is not supported."],
  [
    /requested format is not available/i,
    "This quality is not available. Choose another one.",
  ],
  [
    /HTTP Error 429|too many requests/i,
    "Too many requests. Wait a while, then try again.",
  ],
  [/HTTP Error 403/i, "The site refused the download."],
  [/no space left|ENOSPC/i, "Not enough storage space on your phone."],
  [
    /resolve host|failed to resolve|getaddrinfo|no address associated|network is unreachable|connection (reset|refused|aborted)|timed out|ECONNRESET/i,
    "Network error. Check your connection.",
  ],
  [
    /enter an https link|is not a valid URL/i,
    "Enter a valid link starting with https://",
  ],
  [/needs Android 10/i, "VidWharf needs Android 10 or later."],
  [/wait for downloads to finish/i, "Wait for your downloads to finish first."],
  [/no activity found/i, "No app on your phone can open this file."],
];

export function friendlyError(
  error,
  fallback = "Something went wrong. Please try again.",
) {
  const raw = String(error?.message ?? error);
  const lines = raw.split("\n").filter((l) => l.includes("ERROR:"));
  const text = lines.length ? lines.join("\n") : raw;
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? fallback;
}
