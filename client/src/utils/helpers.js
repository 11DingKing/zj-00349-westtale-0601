export function generateVisitorId() {
  return (
    "visitor_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9)
  );
}

export function getVisitorId() {
  let visitorId = localStorage.getItem("visitorId");
  if (!visitorId) {
    visitorId = generateVisitorId();
    localStorage.setItem("visitorId", visitorId);
  }
  return visitorId;
}

export function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatNumber(num) {
  if (num === null || num === undefined) return 0;
  if (num >= 10000) {
    return (num / 10000).toFixed(1) + "万";
  }
  return num.toLocaleString();
}

export function getWatchedChapters() {
  const data = localStorage.getItem("watchedChapters");
  return data ? JSON.parse(data) : {};
}

export function markChapterWatched(chapterId) {
  const watched = getWatchedChapters();
  watched[chapterId] = Date.now();
  localStorage.setItem("watchedChapters", JSON.stringify(watched));
  return watched;
}

export function isChapterWatched(chapterId) {
  const watched = getWatchedChapters();
  return !!watched[chapterId];
}

export function getLastChapter() {
  return localStorage.getItem("lastChapter");
}

export function setLastChapter(chapterId) {
  localStorage.setItem("lastChapter", chapterId);
}

export function isHtmlContent(str) {
  if (typeof str !== "string" || !str) return false;
  return /<(p|div|h[1-6]|ul|ol|li|blockquote|b|strong|i|em|u|a|img|span|br)\b/i.test(
    str,
  );
}

export function diffLines(oldStr, newStr) {
  const a = (oldStr || "").split(/\r?\n/);
  const b = (newStr || "").split(/\r?\n/);
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const result = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "del", text: a[i] });
      i++;
    } else {
      result.push({ type: "add", text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: "del", text: a[i++] });
  }
  while (j < n) {
    result.push({ type: "add", text: b[j++] });
  }
  return result;
}

export function toBackendDateTime(dayjsObj) {
  if (!dayjsObj) return null;
  const pad = (x) => String(x).padStart(2, "0");
  return (
    `${dayjsObj.year()}-${pad(dayjsObj.month() + 1)}-${pad(dayjsObj.date())}` +
    `T${pad(dayjsObj.hour())}:${pad(dayjsObj.minute())}:${pad(dayjsObj.second())}`
  );
}
