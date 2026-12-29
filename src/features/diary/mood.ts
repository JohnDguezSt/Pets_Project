import type { Mood } from "@/domain/diary/diary";
import { getMessages } from "@/i18n";

export const moodLabel = (mood: Mood, sex: string | null) => getMessages().diary.moods[mood][sex === "female" ? "female" : "male"];
