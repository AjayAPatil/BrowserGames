/* ============================================================================
   Jigsaw Puzzle — Optional AI Image Generation Adapter
   - Zero hardcoded API keys or private credentials in client-side code.
   - Uses an explicitly configured HTTPS (or localhost) endpoint only.
   - Never pretends static images are AI-generated when unconfigured.
   - Caches generated results locally in IndexedDB when user saves/plays.
   Exposed on window.JigsawAI.
   ============================================================================ */
(function (root) {
  "use strict";

  const REQUEST_TIMEOUT_MS = 45000;

  function validateEndpoint(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return { valid: false, url: "", reason: "empty" };
    const trimmed = rawUrl.trim();
    if (!trimmed) return { valid: false, url: "", reason: "empty" };
    try {
      const parsed = new URL(trimmed);
      const isHttps = parsed.protocol === "https:";
      const isLocal =
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
      if (!isHttps && !isLocal) {
        return {
          valid: false,
          url: "",
          reason: "For security, the AI generation endpoint must use HTTPS (or localhost for local development)."
        };
      }
      return { valid: true, url: parsed.toString(), reason: "" };
    } catch (err) {
      return { valid: false, url: "", reason: "Please enter a valid URL starting with https://" };
    }
  }

  function getConfiguredEndpoint() {
    // Allow optional host-provided config or user setting (no secrets!)
    const globalCfg = root.JIGSAW_AI_CONFIG && typeof root.JIGSAW_AI_CONFIG.endpoint === "string"
      ? root.JIGSAW_AI_CONFIG.endpoint
      : "";
    const userCfg = root.JigsawStorage ? root.JigsawStorage.getMeta().settings.aiEndpoint : "";
    const raw = (userCfg || globalCfg || "").trim();
    const check = validateEndpoint(raw);
    return check.valid ? check.url : "";
  }

  function isConfigured() {
    return Boolean(getConfiguredEndpoint());
  }

  function base64ToBlob(base64, mimeType) {
    const clean = base64.replace(/^data:[^;]+;base64,/, "");
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mimeType || "image/png" });
  }

  async function generateImage(opts) {
    const endpoint = getConfiguredEndpoint();
    if (!endpoint) {
      const err = new Error(
        "AI image generation is unavailable because no generation service endpoint is configured. Please configure an optional HTTPS endpoint or use the 50 built-in images."
      );
      err.code = "UNCONFIGURED";
      throw err;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const err = new Error("You appear to be offline. AI image generation requires an internet connection. Enjoy all 50 built-in images offline!");
      err.code = "OFFLINE";
      throw err;
    }

    const prompt = String((opts && opts.prompt) || "").trim();
    const style = String((opts && opts.style) || "Custom Description").trim();
    if (!prompt) {
      const err = new Error("Please enter a description of the image you would like to generate.");
      err.code = "EMPTY_PROMPT";
      throw err;
    }

    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, image/*" },
        body: JSON.stringify({ prompt, style, width: 800, height: 600 }),
        signal: controller ? controller.signal : undefined
      });

      if (!response.ok) {
        const err = new Error(`Generation service returned HTTP ${response.status}. Please check your endpoint and try again.`);
        err.code = "HTTP_ERROR";
        throw err;
      }

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      let blob = null;

      if (contentType.startsWith("image/")) {
        blob = await response.blob();
      } else {
        const data = await response.json();
        if (data && typeof data.imageBase64 === "string" && data.imageBase64) {
          blob = base64ToBlob(data.imageBase64, data.mimeType || "image/png");
        } else if (data && typeof data.imageDataUrl === "string" && data.imageDataUrl.startsWith("data:image/")) {
          const mime = data.imageDataUrl.slice(5, data.imageDataUrl.indexOf(";")) || "image/png";
          blob = base64ToBlob(data.imageDataUrl, mime);
        } else if (data && typeof data.imageUrl === "string" && data.imageUrl) {
          const imgRes = await fetch(data.imageUrl, { signal: controller ? controller.signal : undefined });
          if (!imgRes.ok) throw new Error("Failed to download the generated image from the returned URL.");
          blob = await imgRes.blob();
        } else {
          throw new Error("The configured AI endpoint returned an unexpected response format.");
        }
      }

      if (!blob || !blob.type.startsWith("image/") || blob.size < 100) {
        throw new Error("The response did not contain a valid image.");
      }

      return { blob, prompt, style };
    } catch (err) {
      if (err && err.name === "AbortError") {
        const timeoutErr = new Error("Image generation timed out. Please try again.");
        timeoutErr.code = "TIMEOUT";
        throw timeoutErr;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  root.JigsawAI = {
    validateEndpoint,
    getConfiguredEndpoint,
    isConfigured,
    generateImage
  };
})(window);
