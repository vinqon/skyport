const files = __MANIFEST__;
const entry = __MODULE__;
const status = document.getElementById("startProgress");
const bar = document.getElementById("loadBar");
const retry = document.getElementById("retryLoad");
retry.onclick = () => location.reload();
const total = files.reduce((sum, [, size]) => sum + size, 0);
let received = 0;
let stage = "loading";
function updateProgress() {
  const en = document.documentElement.lang === "en";
  if (stage === "loading") {
    status.textContent =
      (en ? "Loading scenery · " : "加载基础地图　") +
      (received / 1e6).toFixed(1) +
      " / " +
      (total / 1e6).toFixed(1) +
      " MB";
  } else if (stage === "starting") {
    status.textContent = en ? "Building the 3D scene…" : "正在创建三维场景…";
  } else {
    status.textContent = en
      ? "Could not load game files. Check your connection and retry."
      : "资源加载失败，请检查网络后重试。";
  }
}
window.addEventListener("skyport-language", updateProgress);
const core = new Map();
globalThis.skyportData = core;
// Static resources are content-addressed. Retry a transient connection failure,
// but never hand an incomplete packet or an HTML error document to the engine.
globalThis.skyportLoad = async function (url, size) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        cache: attempt ? "reload" : "default",
        signal: AbortSignal.timeout?.(90000),
      });
      if (!res.ok) throw Error(url + " HTTP " + res.status);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length !== size) throw Error("Unexpected size for " + url);
      return bytes;
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 650));
    }
  }
};
async function load() {
  while (files.length) {
    const [url, size] = files.shift();
    core.set(url, await globalThis.skyportLoad(url, size));
    received += size;
    bar.value = (94 * received) / total;
    updateProgress();
  }
}
try {
  await Promise.all(Array.from({ length: 5 }, load));
  stage = "starting";
  updateProgress();
  bar.value = 97;
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
  await import(entry);
  window.removeEventListener("skyport-language", updateProgress);
  core.clear();
  delete globalThis.skyportData;
} catch (e) {
  console.error(e);
  stage = "failed";
  updateProgress();
  retry.hidden = false;
}
