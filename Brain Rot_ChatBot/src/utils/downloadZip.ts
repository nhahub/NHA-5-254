export async function downloadProjectZip(
  endpoint = "/api/download-zip",
  filename = "BrainRot_AI_Gemini.zip"
): Promise<void> {
  const res = await fetch(endpoint, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Download failed (HTTP ${res.status}). Please retry.`);
  }
  const buf = await res.arrayBuffer();
  if (filename.endsWith(".zip")) {
    const header = new Uint8Array(buf.slice(0, 4));
    if (buf.byteLength < 100 || header[0] !== 0x50 || header[1] !== 0x4b) {
      throw new Error(
        "The server returned an invalid archive (likely a temporary timeout page). Please retry in a few seconds."
      );
    }
  }
  const mime = filename.endsWith(".zip") ? "application/zip" : "text/x-python;charset=utf-8";
  const blob = new Blob([buf], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
