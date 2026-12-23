/** Lệnh bé nói trong bài (dùng chung cho client và /api/lesson-command). */
export const LESSON_COMMANDS = ["done", "help", "again", "none"] as const;
export type LessonCommand = (typeof LESSON_COMMANDS)[number];

/** Một câu dài nhất gửi đi: 5 giây PCM16 mono 16 kHz. Dài hơn = chuyện trò trong phòng, bỏ. */
export const COMMAND_RATE = 16000;
export const COMMAND_MAX_SAMPLES = 5 * COMMAND_RATE;

export const isLessonCommand = (x: unknown): x is LessonCommand => LESSON_COMMANDS.includes(x as LessonCommand);
