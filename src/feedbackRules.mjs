import { privateData } from "./privacy.mjs";
export const categories = [
  "General",
  "Incorrect information",
  "Missing detail",
  "Code problem",
  "Outdated information",
  "Missing example",
  "Slow response",
  "Bug",
  "Feature request",
];
export const areas = [
  "Chat",
  "Playground",
  "Documents",
  "Interview",
  "Architecture",
  "Learning",
  "Sandbox",
  "Other",
];
export function validateFeedback(data) {
  if (!data || Array.isArray(data) || typeof data !== "object") return 400;
  const { category, feature, rating, comment, share, question, answer } = data;
  if (
    !categories.includes(category) ||
    !areas.includes(feature) ||
    !["helpful", "unhelpful", "none"].includes(rating) ||
    typeof share !== "boolean" ||
    typeof comment !== "string" ||
    comment.length > 1000
  )
    return 400;
  if (
    Object.keys(data).some(
      (k) =>
        ![
          "category",
          "feature",
          "rating",
          "comment",
          "share",
          ...(share ? ["question", "answer"] : []),
        ].includes(k),
    )
  )
    return 400;
  if (
    (rating === "none" || ["Bug", "Feature request"].includes(category)) &&
    !comment.trim()
  )
    return 400;
  if (
    share &&
    (feature !== "Chat" ||
      typeof question !== "string" ||
      typeof answer !== "string" ||
      !question.trim() ||
      !answer.trim() ||
      question.length > 1500 ||
      answer.length > 4000)
  )
    return 400;
  if (
    [comment, ...(share ? [question, answer] : [])].some(
      (s) =>
        privateData(s) ||
        /fb_[\da-f-]{36}|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/i.test(
          s,
        ),
    )
  )
    return 422;
  return 0;
}
