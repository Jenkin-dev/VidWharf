import { Paths } from "expo-file-system";

export const LOW = 1024 ** 3; // 1 GB

export function storage() {
  try {
    const free = Paths.availableDiskSpace;
    const total = Paths.totalDiskSpace;
    return {
      free,
      total,
      percent: total ? Math.round((free / total) * 100) : 0,
    };
  } catch {
    return null;
  }
}

export const gb = (bytes) => `${(bytes / 1024 ** 3).toFixed(1)} GB`;
