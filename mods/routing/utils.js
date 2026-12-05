import { div, svg, image } from "gpui-kit";

// Default connection target; overridden dynamically by mods/routing/config.json
// or auto-detected from ~/.config/magpie/providers.json.
export const DEFAULT_BASE_URL = "http://127.0.0.1:3425";
// Updates: Herdr has no package manager for a third-party mod, so this one
// looks for its own releases. The look is one HEAD request that follows
// github.com's releases/latest redirect -- no API token, no REST rate limit.
export const UPDATE_REPO = "dorokuma/herdr-magpie";
export const UPDATE_EVERY = 6 * 60 * 60 * 1000;   // the routine look, by the wall clock
export const UPDATE_ASKED = 10 * 60 * 1000;       // the floor between looks a person causes
export const UPDATE_RETRY = [2, 10, 30, 60].map((m) => m * 60 * 1000); // after a failed look
export const RELEASE_NOTES_STORAGE = "routing.releases";
export const RELEASE_NOTES_TTL = 6 * 60 * 60 * 1000;
export const RELEASE_NOTES_RETRY = [5, 15, 60].map((m) => m * 60 * 1000);
export const RELEASE_NOTES_MAX = 2;
export const RELEASE_NOTES_BULLETS = 3;
export const HEADER_GUTTER = 12;
export const HEADER_TOP = 10;
export const BRAND_HEIGHT = 20;
export const RELEASE_NOTES_LINE_MAX = 96;
export const SEMVER = /^\d+\.\d+\.\d+$/;
export const FRAME = 33;          // ms between animation frames (~30 FPS) when focused & animating
export const BG_FRAME = 100;      // ms between animation frames (~10 FPS) when window is unfocused
export const VIS_POLL_MS = 250;   // min interval between fallback layout() visibility probes
export const IDLE_VIS_MS = 500;   // slow heartbeat interval to resume frame timer when idle/hidden
export const QUOTA_POLL_MS = 60000;
export const QUOTA_POLL_BG_MS = 300000;
export const BACKGROUND_POLL_MODES = ["all", "quota", "off"];
export const MAX_AGENTS = 4;      // the stage's four, as in magpie
export const MAX_ACCOUNTS = 6;
export const STAGE_STYLES = ["minimal", "stream", "magpie"];
/** @type {Record<string, string>} */
export const STAGE_STYLE_LABELS = { minimal: "Minimal", stream: "Stream", magpie: "Magpie" };
export const CURL_STATUS_MARKER = "\n__HM_HTTP_STATUS__:";

export const PAD = 18;
export const ROW_H = 28;
export const ROW_GAP = 8;

/** @type {import("gpui-kit").Color[]} */
export const PALETTE = ["#d97757", "#bd8638", "#a59234", "#849e4a", "#5aa66c", "#25a98f",
  "#00a6b0", "#2e9fc9", "#5e95d7", "#858ad7", "#a47fca", "#bb77b1"];
/** @type {Record<string, number>} */
export const HUES = { claude: 0, codex: 9, gemini: 7, copilot: 10, cursor: 5, opencode: 2, crush: 11, goose: 3, pi: 4, omp: 11, omo: 10, dsh: 6 };

/** @type {Record<string, string>} */
export const BUILTIN_ICONS = {
  claude: "claudecode-color", "claude-code": "claudecode-color", anthropic: "claude-color",
  codex: "codex-color", openai: "openai", gemini: "geminicli-color",
  "gemini-web": "gemini-color", "ai-studio": "google-color", aistudio: "google-color",
  google: "google-color", vertexai: "vertexai-color", pi: "pi", "pi-desktop": "pi",
  pig: "pig", omp: "omp", omo: "omo", opencode: "opencode", goose: "goose",
  cursor: "cursor", windsurf: "windsurf", trae: "trae", cline: "cline", roocode: "roocode",
  kiro: "kiro-color", githubcopilot: "githubcopilot", copilot: "copilot-color",
  github: "github", kimi: "kimi", moonshot: "moonshot", agy: "antigravity-color",
  "agy-cli": "antigravity-color", antigravity: "antigravity-color", crush: "crush",
  alma: "alma-color", magpie: "magpie", "remote-magpie": "magpie", workbuddy: "workbuddy-color",
  "workbuddy-ai": "workbuddy-color", codebuddy: "codebuddy-color", devin: "devin",
  stepfun: "stepfun-color", arkapi: "arkapi", volcengine: "volcengine-color",
  doubao: "doubao-color", deepseek: "deepseek-color", qwen: "qwen-color",
  alibabacloud: "alibabacloud-color", bailian: "bailian-color", zhipu: "zhipu-color",
  chatglm: "chatglm-color", minimax: "minimax-color", mistral: "mistral-color",
  meta: "meta-color", grok: "grok", xai: "xai", groq: "groq", ollama: "ollama",
  openrouter: "openrouter", siliconcloud: "siliconcloud-color",
  cloudflare: "cloudflare-color", workersai: "workersai-color",
  perplexity: "perplexity-color", together: "together-color", fireworks: "fireworks-color",
  deepinfra: "deepinfra-color", hyperbolic: "hyperbolic-color", happycoding: "hyperbolic-color",
  submodel: "submodel-color", "agentrouter-github": "submodel-color",
  "agentrouter-linuxdo": "submodel-color", newapi: "newapi-color", aihubmix: "aihubmix-color",
  ppio: "ppio-color", qiniu: "qiniu-color", baidu: "baidu-color", hunyuan: "hunyuan-color",
  tencent: "tencent-color", spark: "spark-color", sensenova: "sensenova-color",
  baichuan: "baichuan-color", yi: "yi", zeroone: "zeroone", cohere: "cohere-color",
  cerebras: "cerebras", sambanova: "sambanova-color", novita: "novita-color",
  chutes: "chutes", lambda: "lambda", baseten: "baseten", replicate: "replicate",
  huggingface: "huggingface-color", vercel: "vercel", aws: "aws", bedrock: "bedrock-color",
  azure: "azure-color", nvidia: "nvidia-color", poe: "poe", monica: "monica-color", coze: "coze",
  "cline-pass": "cline", "stepfun-cn": "stepfun-color", "~keys": "magpie",
};

// UTF-8 string -> Base64, in plain ECMAScript: this mod runs inside Herdr's
// QuickJS, where neither Buffer nor unescape/encodeURI tricks can be counted
// on. An unpaired surrogate encodes as the replacement character, the way
// TextEncoder does.
/** @param {string} str */
export function utf8ToBase64(str) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) { bytes.push(c); continue; }
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const lo = str.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (lo - 0xdc00); i++; }
    }
    if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], d = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (d ?? 0);
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63]
      + (b === undefined ? "=" : alphabet[(n >> 6) & 63])
      + (d === undefined ? "=" : alphabet[n & 63]);
  }
  return out;
}

/** @param {unknown} s */
export function cleanReleaseLine(s) {
  let line = String(s || "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!line) return "";
  const chars = Array.from(line);
  if (chars.length > RELEASE_NOTES_LINE_MAX) {
    let cut = chars.slice(0, RELEASE_NOTES_LINE_MAX - 1).join("");
    const sp = cut.lastIndexOf(" ");
    if (sp > cut.length * 0.6) cut = cut.slice(0, sp);
    line = `${cut.trimEnd()}…`;
  }
  return line;
}

/** @param {any} raw */
export function parseReleaseNotes(raw, maxCount = RELEASE_NOTES_MAX) {
  let list = raw;
  if (typeof raw === "string") {
    try { list = JSON.parse(raw); } catch (_) { return []; }
  }
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const entry of list) {
    if (!entry || entry.draft || entry.prerelease) continue;
    const version = String(entry.tag_name || "").trim().replace(/^v/, "");
    if (!SEMVER.test(version)) continue;
    const date = /^(\d{4}-\d{2}-\d{2})/.exec(String(entry.published_at || entry.created_at || ""))?.[1] || "";
    const lines = String(entry.body || "").replace(/\r\n?/g, "\n").split("\n");
    const notes = [];
    const fallbackNotes = [];
    let inFence = false;
    let skipSection = false;
    for (const rawLine of lines) {
      if (/^\s*```/.test(rawLine)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const hm = /^#{1,4}\s+(.+)$/.exec(rawLine);
      if (hm) {
        skipSection = /^(install|upgrade|verification|checksums?|assets?|downloads?|full changelog)\b/i.test(hm[1].trim());
        continue;
      }
      if (skipSection) continue;
      const bm = /^[-*]\s+(.+)$/.exec(rawLine);
      if (bm) {
        if (notes.length < RELEASE_NOTES_BULLETS) {
          const cleaned = cleanReleaseLine(bm[1]);
          if (cleaned) notes.push(cleaned);
        }
        continue;
      }
      if (
        fallbackNotes.length < 2
        && !/^\s*[-*#>|]/.test(rawLine)
        && !/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(rawLine)
      ) {
        const cleaned = cleanReleaseLine(rawLine);
        if (cleaned && !/^full changelog\s*:/i.test(cleaned)) fallbackNotes.push(cleaned);
      }
    }
    const finalNotes = notes.length > 0 ? notes : fallbackNotes.slice(0, RELEASE_NOTES_BULLETS);
    out.push({ version, date, notes: finalNotes });
    if (out.length >= maxCount) break;
  }
  return out;
}

/** @param {number} ms */
export function fmtCheckAgo(ms) {
  if (ms < 0) ms = 0;
  if (ms < 60000) return "just now";
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ago`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)}h ago`;
  return `${Math.floor(ms / 86400000)}d ago`;
}

/** @param {string | null | undefined} iso */
export function fmtUntilText(iso) {
  if (!iso) return "";
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "soon";
  const m = Math.round(ms / 60000);
  if (m < 60) return `in ${m}m`;
  const h = Math.round(ms / 3600000);
  if (h < 48) return `in ${h}h`;
  const d = Math.round(ms / 86400000);
  return `in ${d}d`;
}

/**
 * @param {any} root
 * @param {string} modName
 */
export function isModVisibleInLayout(root, modName) {
  if (!root || typeof root !== "object") return true;
  let foundAny = false;
  let foundVisible = false;
  /**
   * @param {any} node
   * @param {boolean} visible
   */
  const walk = (node, visible) => {
    if (!node || typeof node !== "object") return;
    const nodeVisible = visible && node.hidden !== true;
    if (node.content?.mod === modName) {
      foundAny = true;
      if (nodeVisible) foundVisible = true;
    }
    if (Array.isArray(node.children)) {
      const activeId = node.type === "stack" && typeof node.active === "string" ? node.active : "";
      for (const child of node.children) {
        walk(child, activeId ? (nodeVisible && child?.id === activeId) : nodeVisible);
      }
    }
  };
  walk(root, true);
  return foundAny ? foundVisible : true;
}

/** @param {any} raw */
export function parseGatewayInfo(raw) {
  let d = raw;
  if (typeof raw === "string") {
    const trimmed = raw.replace(/^\uFEFF/, "").trim();
    if (!trimmed) return null;
    try { d = JSON.parse(trimmed); } catch (_) { return null; }
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const cand = (typeof d.url === "string" && d.url.trim())
    ? d.url.trim()
    : (typeof d.addr === "string" ? d.addr.trim() : "");
  if (!cand) return null;
  const m = /^(?:(https?):\/\/)?(\[[0-9a-fA-F:]+\]|[^/:?#]*):(\d+)\/?$/i.exec(cand);
  if (!m) return null;
  const scheme = (m[1] || "http").toLowerCase();
  const port = Number(m[3]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  let host = (m[2] || "").toLowerCase();
  if (host === "" || host === "0.0.0.0" || host === "[::]") host = "127.0.0.1";
  else if (host !== "127.0.0.1" && host !== "localhost" && host !== "[::1]") return null;
  const hostPort = `${host}:${port}`;
  return {
    baseUrl: `${scheme}://${hostPort}`,
    hostPort,
    pid: Number.isFinite(d.pid) ? d.pid : null,
    serves: typeof d.serves === "string" ? d.serves : "",
    version: typeof d.version === "string" ? d.version : "",
  };
}

/** @param {string} url */
export function loopbackBaseAliases(url) {
  const out = new Set();
  const m = /^(https?:\/\/)(\[[0-9a-fA-F:]+\]|[^/:?#]+)(:\d+)\/?$/i.exec(String(url || "").trim());
  if (!m) return out;
  const prefix = m[1].toLowerCase();
  const suffix = m[3];
  for (const h of ["127.0.0.1", "localhost", "[::1]"]) out.add(`${prefix}${h}${suffix}`);
  return out;
}

/**
 * Validate curl subprocess output, extract trailing HTTP status code when
 * `-w "\n__HM_HTTP_STATUS__:%{http_code}"` is present, and parse JSON body.
 * @param {any} r
 */
export function parseCurlJsonResponse(r) {
  if (r?.code !== 0) {
    throw new Error((r?.stderr || "").trim() || `curl exited ${r?.code ?? "unknown"}`);
  }
  let body = String(r?.stdout ?? "");
  const markerIdx = body.lastIndexOf(CURL_STATUS_MARKER);
  if (markerIdx >= 0) {
    const codeStr = body.slice(markerIdx + CURL_STATUS_MARKER.length).trim();
    body = body.slice(0, markerIdx);
    const status = Number(codeStr);
    if (Number.isInteger(status) && (status < 200 || status >= 300)) {
      let jsonMsg = "";
      try {
        const parsed = JSON.parse(body);
        const cand = parsed?.error?.message
          || (typeof parsed?.error === "string" ? parsed.error : "")
          || parsed?.message;
        if (typeof cand === "string" && cand.trim()) {
          jsonMsg = cand.replace(/\s+/g, " ").trim().slice(0, 160);
        }
      } catch (_) { /* non-JSON error body */ }
      const hint = jsonMsg || body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
      const err = /** @type {Error & { httpStatus?: number }} */ (new Error(hint ? `HTTP ${status}: ${hint}` : `HTTP ${status}`));
      err.httpStatus = status;
      throw err;
    }
  }
  try {
    return JSON.parse(body);
  } catch (e) {
    throw new Error(`Invalid JSON: ${/** @type {any} */ (e)?.message || e}`);
  }
}

/** @param {unknown} raw */
export function redactDiagnosticText(raw) {
  return String(raw ?? "")
    .replace(/(:\/\/)[^/\s@]+@/g, "$1***@")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[redacted]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/([?&](?:key|token|auth)[A-Za-z0-9_-]*=)[^&\s]+/gi, "$1[redacted]")
    .replace(/\b(?:s[k]-[A-Za-z0-9._-]{4,}|tok_[A-Za-z0-9._-]{4,}|gh[pousr]_[A-Za-z0-9_]{6,}|github_pat_[A-Za-z0-9_]{6,}|xox[baprs]-[A-Za-z0-9-]+|AKIA[0-9A-Z]{8,}|ya29\.[A-Za-z0-9._-]+|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{4,})\b/g, "[redacted]")
    .replace(/(\/(?:Users|home)\/)[^/\s]+/g, "$1[redacted]")
    .replace(/([A-Za-z]:\\Users\\)[^\\\s]+/g, "$1[redacted]");
}

/** @type {Array<[RegExp, string]>} */
export const ICON_PATTERNS = [
  [/workbuddy/, "workbuddy-color"], [/codebuddy/, "codebuddy-color"], [/cline/, "cline"],
  [/ai-?studio|google/, "google-color"], [/gemini/, "gemini-color"],
  [/alma/, "alma-color"], [/agy|antigravity/, "antigravity-color"], [/claude|anthropic/, "claude-color"],
  [/codex/, "codex-color"], [/openai|gpt/, "openai"], [/deepseek/, "deepseek-color"],
  [/qwen|bailian|alibaba/, "qwen-color"], [/glm|zhipu/, "zhipu-color"],
  [/minimax/, "minimax-color"], [/step/, "stepfun-color"], [/devin/, "devin"],
  [/cursor/, "cursor"], [/kimi|moonshot/, "kimi"], [/grok|xai/, "grok"],
  [/doubao/, "doubao-color"], [/volc|ark/, "volcengine-color"],
  [/silicon/, "siliconcloud-color"], [/openrouter/, "openrouter"],
  [/cloudflare|workers/, "cloudflare-color"], [/ollama/, "ollama"],
  [/copilot/, "copilot-color"], [/github/, "github"], [/mistral/, "mistral-color"],
  [/hunyuan|tencent/, "hunyuan-color"], [/hyperbolic|happycoding/, "hyperbolic-color"],
  [/agentrouter|submodel/, "submodel-color"], [/newapi|oneapi/, "newapi-color"],
];

export const PNG_ICONS = new Set([
  "pig", "crush", "arkapi", "aihubmix-color", "alibabacloud-color", "alma-color", "antigravity-color",
  "azure-color", "baichuan-color", "baidu-color", "bailian-color", "bedrock-color",
  "chatglm-color", "claude-color", "claudecode-color", "cloudflare-color", "codebuddy-color",
  "codex-color", "cohere-color", "copilot-color", "deepinfra-color", "deepseek-color",
  "doubao-color", "fireworks-color", "gemini-color", "geminicli-color", "google-color",
  "huggingface-color", "hunyuan-color", "hyperbolic-color", "kiro-color", "meta-color",
  "minimax-color", "mistral-color", "monica-color", "newapi-color", "novita-color",
  "nvidia-color", "perplexity-color", "ppio-color", "qiniu-color", "qwen-color",
  "sambanova-color", "sensenova-color", "siliconcloud-color", "spark-color", "stepfun-color",
  "submodel-color", "tencent-color", "together-color", "vertexai-color", "volcengine-color",
  "workbuddy-color", "workersai-color", "zhipu-color",
]);

export const MONO_SVGS = new Set([
  "aws", "baseten", "cerebras", "chutes", "cline", "coze", "cursor", "devin",
  "generic", "github", "githubcopilot", "goose", "grok", "groq", "kimi", "lambda",
  "magpie", "moonshot", "ollama", "omo", "omp", "openai", "opencode", "openrouter",
  "pi", "poe", "replicate", "roocode", "trae", "vercel", "windsurf", "xai", "yi", "zeroone",
]);

/**
 * Bounded Map with true LRU eviction (refreshes insertion order on read and overwrite).
 */
export class LruMap extends Map {
  constructor(max = 1024) {
    super();
    this.max = max;
  }

  /** @param {any} key */
  get(key) {
    if (!super.has(key)) return undefined;
    const val = super.get(key);
    super.delete(key);
    super.set(key, val);
    return val;
  }

  /**
   * @param {any} key
   * @param {any} val
   */
  set(key, val) {
    if (super.has(key)) {
      super.delete(key);
    } else if (this.size >= this.max) {
      const eldest = this.keys().next();
      if (!eldest.done) super.delete(eldest.value);
    }
    return super.set(key, val);
  }

  /**
   * @param {any} key
   * @param {any} val
   */
  put(key, val) {
    this.set(key, val);
    return val;
  }
}

// A Map that counts every write, so a memo keyed on the table itself can tell
// "same table" from "a row was added, replaced or dropped".
export class VersionedMap extends Map {
  constructor() {
    super();
    this.__v = 0;
  }

  get _ver() { return this.__v; }

  /**
   * @param {any} key
   * @param {any} val
   */
  set(key, val) {
    this.__v = (this.__v || 0) + 1;
    return super.set(key, val);
  }

  /** @param {any} key */
  delete(key) {
    const had = super.delete(key);
    if (had) this.__v = (this.__v || 0) + 1;
    return had;
  }

  clear() {
    this.__v = (this.__v || 0) + (this.size ? 1 : 0);
    return super.clear();
  }
}

export class VersionedIconMap extends Map {
  /** @param {Iterable<readonly [any, any]> | null} [entries] */
  constructor(entries) {
    super();
    if (entries) {
      for (const [k, v] of entries) super.set(k, v);
    }
    this.__v = this.size ? 1 : 0;
    /** @type {LruMap | null} */
    this.__memo = null;
    this.__memoVer = 0;
  }

  get _hmVer() { return this.__v; }

  /**
   * @param {any} key
   * @param {any} val
   */
  set(key, val) {
    if (this.has(key) && super.get(key) === val) return this;
    this.__v = (this.__v || 0) + 1;
    return super.set(key, val);
  }

  /** @param {any} key */
  delete(key) {
    const had = super.delete(key);
    if (had) this.__v = (this.__v || 0) + 1;
    return had;
  }

  clear() {
    this.__v = (this.__v || 0) + (this.size ? 1 : 0);
    return super.clear();
  }
}

/** Zero-allocation dual-32bit FNV-1a hash accumulators for hot memoization keys. */
export function hashCreate() {
  return { h1: 0x811c9dc5 | 0, h2: 0x9e3779b1 | 0 };
}

/**
 * @param {{ h1: number, h2: number }} st
 * @param {any} n
 */
export function hashNum(st, n) {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    const tag = n === undefined ? 0x51a7c3 : n === null ? 0x3b9aca07 : Number.isNaN(n) ? 0x27d4eb2f : n > 0 ? 0x165667b1 : 0x4cf5ad43;
    st.h1 = Math.imul(st.h1 ^ tag, 0x01000193);
    st.h2 = Math.imul(st.h2 ^ (tag ^ 0xa5a55a5a), 0x85ebca6b);
    return;
  }
  const lo = n | 0;
  const hi = Math.floor(n / 4294967296) | 0;
  const frac = Math.round((n - Math.trunc(n)) * 1e6) | 0;
  st.h1 = Math.imul(st.h1 ^ lo, 0x01000193);
  st.h1 = Math.imul(st.h1 ^ hi, 0x01000193);
  st.h1 = Math.imul(st.h1 ^ frac, 0x01000193);
  st.h2 = Math.imul(st.h2 ^ (lo + 0x9e3779b9), 0x85ebca6b);
  st.h2 = Math.imul(st.h2 ^ (hi ^ frac), 0xc2b2ae35);
}

/**
 * @param {{ h1: number, h2: number }} st
 * @param {any} s
 */
export function hashStr(st, s) {
  if (s == null) {
    hashNum(st, null);
    return;
  }
  const str = typeof s === "string" ? s : String(s);
  hashNum(st, str.length);
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    st.h1 = Math.imul(st.h1 ^ c, 0x01000193);
    st.h2 = Math.imul(st.h2 ^ (c + i), 0x85ebca6b);
  }
}

/**
 * @param {{ h1: number, h2: number }} st
 * @param {any} v
 */
export function hashVal(st, v) {
  if (v === undefined) { hashNum(st, 0x101); return; }
  if (v === null) { hashNum(st, 0x102); return; }
  const t = typeof v;
  if (t === "boolean") { hashNum(st, v ? 0x103 : 0x104); return; }
  if (t === "number") { hashNum(st, 0x105); hashNum(st, v); return; }
  hashNum(st, 0x106);
  hashStr(st, v);
}

const ICON_MEMO_MAX = 512;
/** @type {LruMap | null} */
let iconMemoPlain = null;

/**
 * @param {any} rawId
 * @param {any} [customMap]
 * @returns {string}
 */
export const resolveIconName = (rawId, customMap) => {
  if (customMap === undefined || customMap === null) {
    iconMemoPlain ??= new LruMap(ICON_MEMO_MAX);
    const hit = iconMemoPlain.get(rawId ?? "");
    if (hit !== undefined) return hit;
    return iconMemoPlain.put(rawId ?? "", resolveIconNameRaw(rawId, customMap));
  }
  const ver = customMap._hmVer;
  if (typeof ver !== "number") return resolveIconNameRaw(rawId, customMap);
  let memo = customMap.__memo;
  if (!memo || customMap.__memoVer !== ver) {
    memo = new LruMap(ICON_MEMO_MAX);
    customMap.__memo = memo;
    customMap.__memoVer = ver;
  }
  const mkey = `${String(rawId ?? "")}`;
  const hit = memo.get(mkey);
  if (hit !== undefined) return hit;
  return memo.put(mkey, resolveIconNameRaw(rawId, customMap));
};

/**
 * @param {any} rawId
 * @param {any} [customMap]
 * @returns {string}
 */
const resolveIconNameRaw = (rawId, customMap) => {
  const s = String(rawId || "").toLowerCase().replace(/^remote-magpie\//, "");
  const mapped = customMap?.get(s) || customMap?.get(rawId);
  if (mapped && (PNG_ICONS.has(mapped) || MONO_SVGS.has(mapped))) return mapped;
  if (Object.prototype.hasOwnProperty.call(BUILTIN_ICONS, s)) return BUILTIN_ICONS[s];
  for (const [re, ic] of ICON_PATTERNS) if (re.test(s)) return ic;
  return "generic";
};

/**
 * @param {string} n
 * @param {number} size
 * @param {any} color
 */
export const iconNamed = (n, size, color) => {
  if (PNG_ICONS.has(n)) return image(`mods/routing/icons/${n}.png`).size(size).flex_none();
  return svg(`mods/routing/icons/${n}.svg`).size(size).flex_none().text_color(color);
};
/**
 * @param {any} id
 * @param {number} size
 * @param {any} color
 * @param {any} [customMap]
 */
export const iconEl = (id, size, color, customMap) => iconNamed(resolveIconName(id, customMap), size, color);

/** @param {any} name */
export const provLabel = (name) => String(name ?? "").replace(/\s*\(local\b[^)]*\)\s*$/i, "") || String(name ?? "");

const TITLE_MEMO = new LruMap(512);
/** @param {any} s */
export const titleCase = (s) => {
  const raw = String(s || "");
  const hit = TITLE_MEMO.get(raw);
  if (hit !== undefined) return hit;
  const out = raw.replace(/\b([a-z])([a-z]*)\b/g, (_, a, b) => a.toUpperCase() + b);
  TITLE_MEMO.put(raw, out);
  return out;
};

export const AGENT_LABELS = Object.assign(Object.create(null), {
  claude: "Claude", "claude-code": "Claude",
  codex: "Codex", alma: "Alma",
  magpie: "Magpie", "remote-magpie": "Magpie",
  gemini: "Gemini", "gemini-cli": "Gemini",
  cursor: "Cursor", opencode: "OpenCode",
  workbuddy: "WorkBuddy", "workbuddy-ai": "WorkBuddy",
  codebuddy: "CodeBuddy", windsurf: "Windsurf",
  roocode: "RooCode", cline: "Cline",
  copilot: "Copilot", githubcopilot: "Copilot",
  kiro: "Kiro", devin: "Devin", crush: "Crush",
  goose: "Goose", trae: "Trae",
  agy: "Agy", "agy-cli": "Agy", antigravity: "Antigravity",
  pi: "Pi", "pi-desktop": "Pi", pig: "Pig",
  omp: "OMP", omo: "OMO", dsh: "DSH",
});

/** @param {any} id */
export const agentLabel = (id) => {
  const raw = String(id || "");
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (Object.hasOwn(AGENT_LABELS, lower)) return AGENT_LABELS[lower];
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

export const CLI_AGENT_ALIASES = Object.assign(Object.create(null), {
  "claude-code": "claude", claudecode: "claude", cc: "claude",
  "gemini-cli": "gemini", "agy-cli": "agy", "pi-desktop": "pi",
  githubcopilot: "copilot", oc: "opencode", factory: "droid",
});

export const CLI_AGENTS = new Set([
  "agy", "aionui", "air", "air-ide", "alma", "ante", "antigravity", "aside",
  "astrbot", "atomcode", "avibe", "cherrystudio", "cindy", "claude",
  "claude-desktop", "claude-science", "cline", "codebuddy", "codex",
  "commandcode", "copilot", "copilot-jetbrains", "craft-agents", "crush",
  "cursor", "cursor-local", "deveco", "devin", "dim", "droid", "ds-bot",
  "dsh", "empryo", "fx", "gemini", "goose", "grok", "grok-app", "grok-build",
  "hanako", "hermes", "jcode", "kigi", "kimi", "kimi-code", "kirocrew", "kun",
  "liveagent", "lody", "mimocode", "minimax-code", "miniq", "morph", "mothx",
  "mu", "muse", "nanobot", "newmax", "nowledge-mem", "obsidian", "omo", "omp",
  "open-code-review", "openbot", "openchamber", "openclaw", "opencode",
  "openmausbot", "openpencil", "paimon", "paseo", "pencil", "penguin", "pi",
  "pig", "prime-agent", "qoder", "qoder-cn", "qwen", "qwenpaw", "raycast",
  "reasonix", "shelley", "snow", "stepcode", "t3code", "tuanjie-cowork",
  "vibe", "vscode", "vscode-insiders", "vscodium", "workbuddy", "workbuddy-ai",
  "zcode", "zed", "zoo-code",
]);

/** @param {any} id */
export const resolveCliAgent = (id) => {
  const raw = String(id || "").trim().toLowerCase();
  if (!raw) return "";
  const canonical = Object.hasOwn(CLI_AGENT_ALIASES, raw) ? CLI_AGENT_ALIASES[raw] : raw;
  return CLI_AGENTS.has(canonical) ? canonical : "";
};

/**
 * @param {any} err
 * @param {boolean} [masked]
 */
export const shortQuotaError = (err, masked) => {
  const raw = String(err || "").trim();
  if (!raw) return "";
  if (!masked) return raw;
  const code = /\b([45]\d{2})\b/.exec(raw)?.[1];
  return code ? `Error (${code})` : "Error (masked)";
};

/**
 * @param {any} model
 * @param {any} [provider]
 * @param {any} [acct]
 */
export const shortModelName = (model, provider, acct) => {
  const m = String(model || "").trim();
  if (!m) return "";
  const slash = m.indexOf("/");
  if (slash > 0) {
    const prefix = m.slice(0, slash).toLowerCase();
    const rest = m.slice(slash + 1);
    if (rest && (prefix === String(provider || "").toLowerCase() || prefix === String(acct || "").toLowerCase())) {
      return rest;
    }
  }
  return m;
};

export const HTTP_REASONS = Object.assign(Object.create(null), {
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found",
  408: "Timeout", 429: "Rate Limit", 500: "Server Error", 502: "Bad Gateway",
  503: "Unavailable", 504: "Gateway Timeout", 529: "Overloaded",
});

export const PROMPT_PART_COLORS = Object.assign(Object.create(null), {
  system: "#64748b", tools: "#8b5cf6", skills: "#06b6d4",
  memory: "#10b981", results: "#f59e0b", chat: "#3b82f6",
});

export const PROMPT_PART_NAMES = Object.assign(Object.create(null), {
  system: "sys", tools: "tools", skills: "skills",
  memory: "mem", results: "results", chat: "chat",
});

/** @param {any} s */
export const stripAnsi = (s) => String(s ?? "").replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
/** @param {any} s */
export const shellQuote = (s) => `'${String(s ?? "").replace(/'/g, "'\\''")}'`;

/** @param {any} stdout */
export const parseAgentStatus = (stdout) => {
  for (const raw of stripAnsi(stdout).split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.startsWith("  ") || /^\s*(magpie:|20\d\d\/|!)/.test(line)) continue;
    const effortMatch = /·\s*effort\s+([a-z0-9_-]+)/i.exec(line);
    const cols = line.trim().split(/\s{2,}/);
    const modelRaw = cols[1] && cols[1] !== "—" && !cols[1].startsWith("http") ? cols[1].trim() : "";
    return {
      model: modelRaw.replace(/^magpie\//, ""),
      effort: effortMatch ? effortMatch[1].toLowerCase() : "",
    };
  }
  return { model: "", effort: "" };
};

const MODEL_EFFORTS_RE = /^(?:(?:off|none|min|minimal|low|med|medium|normal|default|high|xhigh|x-high|extra-high|extra_high|extrahigh|max|ultra)\/)+(?:off|none|min|minimal|low|med|medium|normal|default|high|xhigh|x-high|extra-high|extra_high|extrahigh|max|ultra)$/i;

/** @param {any} stdout */
export const parseAgentModels = (stdout) => {
  const models = [];
  const seen = new Set();
  for (const raw of stripAnsi(stdout).split(/\r?\n/)) {
    if (/^\s+\S+\s+is shown\b/i.test(raw) || /:\s+\d+\s+more models/i.test(raw)) break;
    if (!/^\s{2}\S/.test(raw)) continue;
    const cols = raw.trim().split(/\s{2,}/);
    if (cols.length < 2 || !/^[a-zA-Z0-9._:@-]+\/[a-zA-Z0-9._:@/-]+$/.test(cols[0])) continue;
    const id = cols[0];
    if (seen.has(id)) continue;
    seen.add(id);
    const lastCol = cols[cols.length - 1];
    if (MODEL_EFFORTS_RE.test(lastCol)) {
      const efforts = lastCol.toLowerCase().split("/");
      const mid = cols.slice(1, -1).join("  ").trim();
      models.push({
        id,
        label: mid || shortModelName(id, id.slice(0, id.indexOf("/"))),
        efforts,
      });
    } else {
      models.push({
        id,
        label: cols.slice(1).join("  ").trim(),
        efforts: [],
      });
    }
  }
  return models;
};

/** @param {any} stdout */
export const parseProfiles = (stdout) => {
  const out = [];
  for (const raw of stripAnsi(stdout).split(/\r?\n/)) {
    if (/^\s*(magpie:|20\d\d\/|\+|!)/.test(raw)) continue;
    const activeMatch = /^\s*[✓✔*●]\s+([^\s:]+)(?:\s{2,}(.*))?$/.exec(raw);
    if (activeMatch) {
      out.push({ name: activeMatch[1].trim(), summary: (activeMatch[2] || "").trim(), active: true });
      continue;
    }
    if (!/^\s{2}[^\s]/.test(raw)) continue;
    const m = /^\s{2}([^\s:]+)\s{2,}(.+)$/.exec(raw);
    if (m) out.push({ name: m[1].trim(), summary: m[2].trim(), active: false });
  }
  return out;
};

/**
 * @param {any} r
 * @param {boolean} [isLight]
 */
export const computeTimingPhases = (r, isLight = false) => {
  if (!r?.done || !(r.ms > 0)) return [];
  const total = Math.round(r.ms);
  const tr = r.tries?.[r.tries.length - 1];
  const mask = Math.max(0, Math.round(r.masking || 0));
  const netObj = tr?.net;
  const tlsAndConn = netObj ? ((netObj.pool || ((netObj.dns || 0) + (netObj.connect || 0) + (netObj.tls || 0))) + (netObj.send || 0) + (netObj.wait || 0)) : 0;
  let net = Math.max(0, Math.round(tlsAndConn));
  let think = (r.firstReasoning != null && r.firstText != null && r.firstText > r.firstReasoning)
    ? Math.round(r.firstText - r.firstReasoning)
    : Math.max(0, Math.round(r.reasoning || 0));
  let stream = r.flow > 0 ? Math.round(r.flow) : 0;
  if (!net && !think && !stream && r.ttft != null) {
    net = Math.max(0, Math.round(r.ttft - mask));
    stream = Math.max(0, Math.round(total - r.ttft));
  } else if (!stream && r.ttft != null && total > r.ttft + think) {
    stream = Math.max(0, Math.round(total - r.ttft - think));
  }
  /** @type {Array<{ label: string, ms: number, color: import("gpui-kit").Color }>} */
  const raw = /** @type {any} */ ([
    mask >= 20 ? { label: "Mask", ms: mask, color: isLight ? "#94a3b8" : "#475569" } : null,
    net >= 20 ? { label: "Net", ms: net, color: "#64748b" } : null,
    think >= 20 ? { label: "Think", ms: think, color: "#60a5fa" } : null,
    stream >= 20 ? { label: "Stream", ms: stream, color: isLight ? "#2563eb" : "#3b82f6" } : null,
  ].filter(Boolean));
  if (!raw.length) return [];
  const sum = raw.reduce((s, p) => s + p.ms, 0);
  if (sum <= 0) return [];
  return raw;
};

const HUE_MEMO = new LruMap(1024);
/**
 * @param {any} id
 * @returns {import("gpui-kit").Color}
 */
export const hueOf = (id) => {
  const s = String(id || "");
  const memo = HUE_MEMO.get(s);
  if (memo !== undefined) return memo;
  HUE_MEMO.put(s, hueRaw(s));
  return HUE_MEMO.get(s);
};
/**
 * @param {string} s
 * @returns {import("gpui-kit").Color}
 */
const hueRaw = (s) => {
  if (Object.prototype.hasOwnProperty.call(HUES, s)) return PALETTE[HUES[s]];
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
};
/** @param {number} k */
export const easeIO = (k) => (1 - Math.cos(Math.PI * k)) / 2;
/** @type {((hex: any, a: number) => import("gpui-kit").Color) & { __memo?: Map<string, import("gpui-kit").Color> }} */
export const rgba = (hex, a) => {
  const memo = rgba.__memo ??= new Map();
  const key = `${hex}\u0000${a}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(a) ? a : 0));
  const out = /** @type {import("gpui-kit").Color} */ (`#${hex.slice(1)}${Math.round(clamped * 255).toString(16).padStart(2, "0")}`);
  if (typeof hex === "string" && hex.length === 7 && hex[0] === "#" && memo.size < 1024) memo.set(key, out);
  return out;
};
/** @param {any} hex */
export const parseLightHex = (hex) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (h.length === 8) {
    const a = parseInt(h.slice(6, 8), 16) / 255;
    if (a < 0.5) return null;
  }
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 140;
};
/** @param {any} t */
export const isLightTheme = (t, keys = ["surface", "canvas", "raised", "background"]) => {
  for (const k of keys) {
    const v = parseLightHex(t?.[k]);
    if (v !== null) return v;
  }
  return false;
};
/** @type {any} */
let paletteMemoT = null;
/** @type {{ ok: import("gpui-kit").Color, warn: import("gpui-kit").Color, pulse: import("gpui-kit").Color, err: import("gpui-kit").Color, light: boolean } | null} */
let paletteMemoVal = null;
/** @param {any} t */
export const statusPalette = (t) => {
  if (t === paletteMemoT && paletteMemoVal !== null) return paletteMemoVal;
  const out = statusPaletteRaw(t);
  paletteMemoT = t;
  paletteMemoVal = out;
  return out;
};
/**
 * @param {any} t
 * @returns {{ ok: import("gpui-kit").Color, warn: import("gpui-kit").Color, pulse: import("gpui-kit").Color, err: import("gpui-kit").Color, light: boolean }}
 */
const statusPaletteRaw = (t) => (isLightTheme(t)
  ? { ok: "#15803d", warn: "#b45309", pulse: "#d97706", err: "#dc2626", light: true }
  : { ok: "#34d399", warn: "#d4b06a", pulse: "#facc15", err: "#e26a6a", light: false });

/** @param {any} hex */
export const hexRgb = (hex) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};
/**
 * @param {any} a
 * @param {any} b
 */
export const hexDist = (a, b) => {
  const x = hexRgb(a), y = hexRgb(b);
  if (!x || !y) return null;
  return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2]));
};
const LAYER_STEP = 6;
/** @type {any} */
let surfaceTokensT = null;
/** @type {any} */
let surfaceTokensBare = null;
/** @type {Record<string, import("gpui-kit").Color> | null} */
let surfaceTokensVal = null;
/**
 * @param {any} t
 * @param {boolean} [bare]
 * @returns {Record<string, import("gpui-kit").Color>}
 */
export const surfaceTokens = (t, bare) => {
  if (!bare) return {
    panelBg: t.surface, cardBg: t.canvas, stagePillBg: t.canvas,
    chipBg: t.canvas, innerChipBg: t.surface, popBg: t.surface, popWellBg: t.canvas,
  };
  if (t === surfaceTokensT && bare === surfaceTokensBare && surfaceTokensVal !== null) return surfaceTokensVal;
  const bg = t.background;
  /**
   * @param {any} wanted
   * @param {any[]} others
   */
  const pick = (wanted, others) => {
    const d = hexDist(wanted, bg);
    if (d !== null && d >= LAYER_STEP) return wanted;
    for (const c of others) if (hexDist(c, bg) !== null && /** @type {number} */ (hexDist(c, bg)) >= LAYER_STEP) return c;
    return wanted;
  };
  /**
   * @param {any} wanted
   * @param {any} against
   * @param {any[]} others
   */
  const pick2 = (wanted, against, others) => {
    const d = hexDist(wanted, against);
    if (d !== null && d >= LAYER_STEP) return wanted;
    for (const c of others) {
      const dc = hexDist(c, against);
      if (dc !== null && dc >= LAYER_STEP) return c;
    }
    return null;
  };
  const cardBg = pick(t.canvas, [t.surface, t.raised]);
  const stagePillBg = pick2(t.background, cardBg, [t.raised, t.surface]) ?? cardBg;
  const chipBg = cardBg;
  const innerChipBg = pick2(t.surface, cardBg, [t.background, t.raised]) ?? t.surface;
  const popBg = pick(t.popover ?? t.surface, [t.surface, cardBg]);
  const popWellBg = pick2(t.canvas, popBg, [t.background, t.surface]) ?? cardBg;
  const out = {
    panelBg: bg, cardBg, stagePillBg, chipBg, innerChipBg, popBg, popWellBg,
  };
  surfaceTokensT = t;
  surfaceTokensBare = bare;
  surfaceTokensVal = out;
  return out;
};

/** @type {Record<string, string>} */
export const EFFORT_ALIASES = {
  none: "off",
  min: "minimal",
  med: "medium",
  normal: "medium",
  default: "medium",
  "x-high": "xhigh",
  "extra-high": "xhigh",
  extra_high: "xhigh",
  extrahigh: "xhigh",
};

/** @type {Record<string, { color: import("gpui-kit").Color, bold: boolean }>} */
export const EFFORT_STYLES_LIGHT = {
  off: { color: "#64748B", bold: false },
  minimal: { color: "#566B87", bold: false },
  low: { color: "#0284C7", bold: false },
  medium: { color: "#2563EB", bold: false },
  high: { color: "#B45309", bold: true },
  xhigh: { color: "#D94E08", bold: true },
  max: { color: "#DC2E18", bold: true },
  ultra: { color: "#B91C1C", bold: true },
};

/** @type {Record<string, { color: import("gpui-kit").Color, bold: boolean }>} */
export const EFFORT_STYLES_DARK = {
  off: { color: "#7C8496", bold: false },
  minimal: { color: "#93A8C4", bold: false },
  low: { color: "#56B4F9", bold: false },
  medium: { color: "#6088FF", bold: false },
  high: { color: "#FBBF24", bold: true },
  xhigh: { color: "#FB923C", bold: true },
  max: { color: "#F96444", bold: true },
  ultra: { color: "#F4434A", bold: true },
};

/**
 * @param {any} effort
 * @param {boolean} [light]
 * @returns {{ color: import("gpui-kit").Color, bold: boolean }}
 */
export function effortTone(effort, light) {
  const raw = String(effort || "").trim().toLowerCase();
  const norm = raw ? (EFFORT_ALIASES[raw] || raw) : "";
  const table = light ? EFFORT_STYLES_LIGHT : EFFORT_STYLES_DARK;
  return table[norm] || { color: light ? "#64748B" : "#8B949E", bold: false };
}

/** @param {any} r */
export function normalizeSourceId(r) {
  const sess = String(r?.session ?? "").trim();
  if (sess) return sess;
  return String(r?.conv ?? "").trim();
}

/** @param {any} r */
export function routeSourceInfo(r) {
  const rawId = normalizeSourceId(r);
  const isSession = Boolean(String(r?.session ?? "").trim());
  /** @type {import("gpui-kit").Color} */
  const color = rawId ? hueOf(rawId) : "#64748B";
  const kind = String(r?.kind || "").trim().toLowerCase();
  const kindLabel = kind === "system" ? "sys" : (kind && kind !== "routing" ? kind : "");
  const tierRaw = String(r?.tier || "").trim().toLowerCase();
  const isFast = tierRaw === "priority" || tierRaw === "fast";
  const turn = Number(r?.affinity?.turn || 0);
  return { rawId, isSession, color, kind, kindLabel, isFast, turn };
}

/** @param {any} n */
export function fmtTokValue(n) {
  if (!n) return "—";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}

/** @param {any} ms */
export function fmtMsValue(ms) {
  if (ms == null) return "—";
  if (ms >= 60000) return `${(ms / 60000).toFixed(1)}m`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
}

/** @param {number} ms */
export function fmtElapsedValue(ms) {
  if (ms < 1000) return "<1s";
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

/** @param {any} r */
export function toksPerSValue(r) {
  const out = r.out ?? 0, ms = r.ms ?? 0;
  if (!ms || !out) return "—";
  const tail = ms - (r.ttft ?? 0);
  const gen = tail >= 500 && tail >= ms * 0.25 ? tail : ms;
  return `${Math.max(1, Math.round(out / (gen / 1000)))} tok/s`;
}

/** @param {any} r */
export function cacheHitValue(r) {
  let prompt = 0, read = 0;
  for (const u of r?.usage || []) {
    if (u.cache_unknown) continue;
    read += u.cache_read || 0;
    prompt += (u.in || 0) + (u.cache_read || 0) + (u.cache_write || 0);
  }
  if (!prompt) return null;
  return Math.round((read / prompt) * 100);
}

/**
 * Format an ISO timestamp safely as HH:MM:SS, returning "" for invalid timestamps.
 * @param {any} iso
 * @returns {string}
 */
export function fmtRouteTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join(":");
}

/**
 * Compute non-negative elapsed milliseconds from an ISO timestamp safely.
 * @param {number} now
 * @param {any} iso
 * @returns {number}
 */
export function elapsedSinceIso(now, iso) {
  const ts = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, now - ts);
}

/**
 * Validate CLI tokens passed to `magpie` so empty, control-char, whitespace, `-` flag, or shell/cmd metacharacter strings are rejected.
 * @param {unknown} v
 * @returns {v is string}
 */
export function isSafeCliToken(v) {
  return typeof v === "string" && v.length > 0 && !/^-|[\x00-\x1f\x7f\s;&|`$<>"']/.test(v);
}

/**
 * Compute remaining percentage [0..100] for one quota window object.
 * @param {any} w
 * @returns {number}
 */
export function winLeftValue(w) {
  if (w?.unlimited) return 100;
  if (w?.remaining != null) return w.remaining;
  if (w?.used != null) return Math.max(0, 100 - w.used);
  return 100;
}

/**
 * Build unified progress-bar visuals for both the expanded quota panel and collapsed hover card.
 * @param {any} w
 * @param {{ ok: import("gpui-kit").Color, warn: import("gpui-kit").Color, err: import("gpui-kit").Color }} pal
 */
export function quotaWindowBarSpec(w, pal) {
  const left = winLeftValue(w);
  const frac = w?.unlimited ? 1 : Math.max(0, Math.min(1, left / 100));
  const exhausted = !w?.unlimited && Math.round(left) <= 0;
  const color = w?.unlimited ? pal.ok : left < 10 ? pal.err : left < 30 ? pal.warn : pal.ok;
  const valText = w?.unlimited ? "Unlimited" : exhausted ? "Exhausted" : `${Math.round(left)}%`;
  return { left, frac, exhausted, color, valText };
}
