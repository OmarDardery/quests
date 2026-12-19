/** Settings → About: links and the problem report. */
export const REPO = "https://github.com/omardardery/quests";
const SUPPORT = "quests-support@dardery.work";
/** Android release for an API level, for the problem report. */
const ANDROID: Record<number, string> = { 26: "8", 27: "8.1", 28: "9", 29: "10", 30: "11", 31: "12", 32: "12L", 33: "13", 34: "14", 35: "15", 36: "16" };

/** mailto: with the app version, Android version and device filled in; the user sees it before sending. */
export function problemMail(cap: { sdkInt: number; deviceModel?: string } | null): string {
  const facts = [`App ${__APP_VERSION__}`];
  if (cap?.sdkInt) facts.push(`Android ${ANDROID[cap.sdkInt] ?? `API ${cap.sdkInt}`}`);
  if (cap?.deviceModel) facts.push(cap.deviceModel);
  const body = `\n\n\n${facts.join(" · ")}`;
  return `mailto:${SUPPORT}?subject=${encodeURIComponent(`Quests ${__APP_VERSION__}`)}&body=${encodeURIComponent(body)}`;
}
