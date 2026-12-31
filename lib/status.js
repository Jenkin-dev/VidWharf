import { File } from "expo-file-system";
import Ytdlp from "../modules/ytdlp";
import { getStatus, removeStatus } from "./store";

const DAY = 24 * 60 * 60 * 1000;

export async function deleteStatus(item) {
  try {
    await Ytdlp.remove(item.uri);
  } catch (e) {
    console.log(e);
    if (new File(item.uri).exists) throw e; // keep it listed so it can be retried
  }
  removeStatus(item.id);
}

// Runs when the app opens
export async function deleteExpired() {
  for (const item of getStatus()) {
    if (Date.now() - item.created > DAY)
      await deleteStatus(item).catch(() => {});
  }
}
