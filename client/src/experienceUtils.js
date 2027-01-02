const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const EXPERIENCE_PROOF_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function toMonthInputValue(value) {
  if (typeof value !== "string") return "";
  const date = value.trim();

  let match = date.match(/^(\d{4})-(\d{1,2})$/);
  if (match) {
    const month = Number(match[2]);
    return month >= 1 && month <= 12
      ? `${match[1]}-${String(month).padStart(2, "0")}`
      : "";
  }

  match = date.match(/^(\d{1,2})[/-](\d{4})$/);
  if (match) {
    const month = Number(match[1]);
    return month >= 1 && month <= 12
      ? `${match[2]}-${String(month).padStart(2, "0")}`
      : "";
  }

  match = date.match(/^(\d{4})[/-](\d{1,2})$/);
  if (match) {
    const month = Number(match[2]);
    return month >= 1 && month <= 12
      ? `${match[1]}-${String(month).padStart(2, "0")}`
      : "";
  }

  match = date.match(/^([a-z]+)[\s,.-]+(\d{2,4})$/i);
  if (!match) return "";

  const monthIndex = MONTH_NAMES.findIndex((month) =>
    month.startsWith(match[1].toLowerCase())
  );
  if (monthIndex === -1) return "";

  const year = match[2].length === 2 ? `20${match[2]}` : match[2];
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

export function formatExperienceDate(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  if (value.trim().toLowerCase() === "present") return "Present";

  const monthValue = toMonthInputValue(value);
  if (!monthValue) return value;

  const [year, month] = monthValue.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function isCurrentlyWorking(data) {
  return (
    data?.currentlyWorking === true ||
    String(data?.endDate || "").trim().toLowerCase() === "present"
  );
}

export function getExperienceProofUrl(proof) {
  if (!proof || !EXPERIENCE_PROOF_TYPES.has(proof.type)) return "";

  const prefix = `data:${proof.type};base64,`;
  if (typeof proof.data !== "string" || !proof.data.startsWith(prefix)) {
    return "";
  }

  const payload = proof.data.slice(prefix.length);
  return payload &&
    /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      payload
    )
    ? proof.data
    : "";
}
