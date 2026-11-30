import { skinAnalysisUrl } from "./skin-config.js";

const find = (id) => document.getElementById(`skin-${id}`);
const video = find("camera");
const preview = find("preview");
const file = find("file");
const open = find("open");
const select = find("select");
const capture = find("capture");
const reset = find("reset");
const submit = find("submit");
const status = find("status");
const results = find("results");
const course = find("course");
const concern = find("concern");
const courseResult = find("course-result");
const coursePrice = find("course-price");

const menu = {
  pores: {
    name: "淨化毛孔（NT$899）",
    reason: "價目表列為基礎保養，可先詢問毛孔清潔流程。",
    price: "#price-basic",
  },
  spots: {
    name: "B3煙鹼醯胺亮膚（NT$1,099）",
    reason: "屬於價目表的亮膚保養選項，可先詢問是否符合你的保養需求。",
    price: "#price-brightening",
  },
  wrinkles: {
    name: "DNA緊緻抗老課程（NT$1,350）",
    reason: "屬於價目表的抗老／緊緻系列，可先詢問細紋相關的保養內容。",
    price: "#price-firming",
  },
  acneAppearance: {
    name: "自然茶樹鎮痘課程（NT$1,099）",
    reason: "屬於痘痘肌／角質調理系列，先諮詢當天膚況是否適合安排。",
    price: "#price-acne",
  },
};

function resetCourse() {
  course.hidden = true;
  concern.value = "";
  courseResult.textContent = "";
  coursePrice.hidden = true;
}

concern.addEventListener("change", () => {
  const selected = menu[concern.value];
  courseResult.textContent = selected ? selected.name + "。 " + selected.reason : "";
  coursePrice.hidden = !selected;
  if (selected) coursePrice.href = selected.price;
});

const historyItems = find("history-items");
const historyStatus = find("history-status");
const historyKey = "hahabeauty.skin-analysis.history.v1";
const historyLimit = 30;
const formatDate = new Intl.DateTimeFormat("zh-TW", { dateStyle: "medium", timeStyle: "short" });

function readHistory() {
  const records = JSON.parse(localStorage.getItem(historyKey) ?? "[]");
  if (!Array.isArray(records)) return [];
  return records.filter((record) =>
    typeof record?.id === "string" &&
    Number.isFinite(Date.parse(record.date)) &&
    Array.isArray(record.observations) &&
    record.observations.every((item) =>
      typeof item?.label === "string" &&
      typeof item.area === "string" &&
      typeof item.description === "string"
    )
  );
}

function renderHistory() {
  historyItems.replaceChildren();
  try {
    const records = readHistory();
    historyStatus.textContent = records.length ? "" : "目前沒有分析紀錄。";
    for (const record of records) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      const list = document.createElement("ul");
      const remove = document.createElement("button");
      summary.textContent = formatDate.format(new Date(record.date)) + (record.demo ? "（範例）" : "");
      for (const observation of record.observations) {
        const item = document.createElement("li");
        item.textContent = observation.label + " · " + observation.area + "｜" + observation.description;
        list.append(item);
      }
      remove.type = "button";
      remove.className = "btn btn-outline";
      remove.textContent = "刪除這筆紀錄";
      remove.addEventListener("click", () => {
        try {
          const remaining = readHistory().filter((item) => item.id !== record.id);
          localStorage.setItem(historyKey, JSON.stringify(remaining));
          renderHistory();
          historyItems.querySelector("summary")?.focus();
        } catch {
          historyStatus.textContent = "無法刪除紀錄，請確認瀏覽器的儲存設定。";
        }
      });
      details.append(summary, list, remove);
      historyItems.append(details);
    }
  } catch {
    historyStatus.textContent = "無法讀取本機分析紀錄。";
  }
}

function saveHistory(observations, demo) {
  try {
    const record = { id: crypto.randomUUID(), date: new Date().toISOString(), observations, demo };
    const records = [record, ...readHistory()].slice(0, historyLimit);
    localStorage.setItem(historyKey, JSON.stringify(records));
    renderHistory();
    historyStatus.textContent = "已儲存本次分析。";
  } catch {
    historyStatus.textContent = "本次分析無法儲存，結果仍可在上方查看。";
  }
}

window.addEventListener("storage", (event) => {
  if (event.key === historyKey || event.key === null) renderHistory();
});
renderHistory();

let stream;
let photo;
let previewUrl;
let revision = 0;

function stopCamera() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  video.hidden = true;
  capture.hidden = true;
  capture.disabled = true;
}

function clearPhoto() {
  revision++;
  photo = undefined;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  preview.removeAttribute("src");
  preview.hidden = true;
  reset.hidden = true;
  submit.hidden = true;
  results.hidden = true;
  results.replaceChildren();
  resetCourse();
}

function showPhoto(blob) {
  clearPhoto();
  photo = blob;
  previewUrl = URL.createObjectURL(blob);
  preview.src = previewUrl;
  preview.hidden = false;
  reset.hidden = false;
  submit.hidden = false;
  status.textContent = "請確認照片清楚，再送出分析。";
}

function encodeImage(source, width, height) {
  const scale = Math.min(1, 1024 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Image encoding failed")), "image/jpeg", 0.88);
  });
}

open.addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    file.click();
    return;
  }
  const attempt = ++revision;
  open.disabled = true;
  select.disabled = true;
  submit.disabled = true;
  status.textContent = "等待相機權限…";
  try {
    const camera = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false,
    });
    if (revision !== attempt) {
      camera.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = camera;
    video.srcObject = camera;
    await video.play();
    if (revision !== attempt) return;
    clearPhoto();
    video.hidden = false;
    capture.hidden = false;
    capture.disabled = false;
    status.textContent = "將臉對準畫面中央，再按下拍照。";
  } catch {
    if (revision !== attempt) return;
    stopCamera();
    status.textContent = "無法開啟相機。請確認相機權限，或點「選取照片」。";
  } finally {
    open.disabled = Boolean(stream);
    select.disabled = false;
    submit.disabled = false;
  }
});

select.addEventListener("click", () => file.click());
file.addEventListener("change", async () => {
  const selected = file.files[0];
  file.value = "";
  if (!selected) return;
  stopCamera();
  const attempt = ++revision;
  open.disabled = true;
  submit.disabled = true;
  select.disabled = true;
  try {
    const bitmap = await createImageBitmap(selected);
    try {
      const blob = await encodeImage(bitmap, bitmap.width, bitmap.height);
      if (revision !== attempt) return;
      showPhoto(blob);
    } finally {
      bitmap.close();
    }
  } catch {
    if (revision === attempt) status.textContent = "無法讀取這張照片，請重新拍照或選擇 JPG、PNG。";
  } finally {
    open.disabled = Boolean(stream);
    submit.disabled = false;
    select.disabled = false;
  }
});

capture.addEventListener("click", async () => {
  if (!video.videoWidth) return;
  const attempt = ++revision;
  capture.disabled = true;
  try {
    const blob = await encodeImage(video, video.videoWidth, video.videoHeight);
    if (revision !== attempt) return;
    stopCamera();
    open.disabled = false;
    showPhoto(blob);
  } catch {
    if (revision !== attempt) return;
    capture.disabled = false;
    status.textContent = "拍照失敗，請再試一次。";
  }
});

reset.addEventListener("click", () => {
  clearPhoto();
  status.textContent = "可以重新拍照。";
});

submit.addEventListener("click", async () => {
  if (!photo || submit.disabled) return;
  const attempt = revision;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  submit.disabled = true;
  open.disabled = true;
  reset.disabled = true;
  select.disabled = true;
  results.hidden = true;
  results.replaceChildren();
  resetCourse();
  status.textContent = "正在分析照片…";
  try {
    const response = await fetch(skinAnalysisUrl, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: photo,
      signal: controller.signal,
    });
    if (revision !== attempt) return;
    if (response.status === 429) {
      status.textContent = "分析次數已達上限，請稍後再試。";
      return;
    }
    if (!response.ok) throw new Error("Analysis unavailable");
    const data = await response.json();
    if (revision !== attempt) return;
    if (!data.usable) {
      status.textContent = data.message;
      return;
    }
    const observations = [
      ["毛孔", data.pores],
      ["斑點", data.spots],
      ["皺紋", data.wrinkles],
      ["痘痘外觀", data.acneAppearance],
    ].map(([label, { area, description }]) => ({ label, area, description }));
    for (const { label, area: location, description } of observations) {
      const item = document.createElement("li");
      const heading = document.createElement("h3");
      const area = document.createElement("p");
      const detail = document.createElement("p");
      heading.textContent = label;
      area.textContent = "部位：" + location;
      detail.textContent = description;
      item.append(heading, area, detail);
      results.append(item);
    }
    results.hidden = false;
    course.hidden = false;
    saveHistory(observations, false);
    status.textContent = "分析完成";
  } catch {
    if (revision === attempt) status.textContent = "暫時無法完成分析，請稍後再試。";
  } finally {
    clearTimeout(timeout);
    submit.disabled = false;
    open.disabled = false;
    reset.disabled = false;
    select.disabled = false;
  }
});

window.addEventListener("pagehide", () => {
  stopCamera();
  clearPhoto();
  open.disabled = !skinAnalysisUrl;
  select.disabled = !skinAnalysisUrl;
});

if (skinAnalysisUrl) {
  open.disabled = false;
  select.disabled = false;
  status.textContent = "";
}
