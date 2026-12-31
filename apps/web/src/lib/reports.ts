export type ReportKind = "comment" | "reply" | "list";

export const reportKinds: ReportKind[] = ["comment", "reply", "list"];

export const reportReasons: Record<string, string> = {
  harassment: "Harassment or threats",
  hate: "Hate or slurs",
  spoiler: "Spoiler",
  sexual: "Sexual content",
  spam: "Spam or links to pirated copies",
  other: "Something else",
};
