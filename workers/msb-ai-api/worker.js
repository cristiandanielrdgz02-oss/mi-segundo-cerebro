// ============================================================
// MI SEGUNDO CEREBRO — CLOUDFLARE WORKER
// MSB AI API v7.0-preview — ADMIN + WATCHDOG + AI API
// Compatible con el frontend MSB 7.0-preview
// No contiene claves privadas.
// Configura las claves como Secrets en Cloudflare.
// ============================================================

const APP_ORIGIN = "https://mi-segundo-cerebro-2e2.pages.dev";

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const DEFAULT_OPENAI_VISION_MODEL = "gpt-5.4-mini";
const DEFAULT_OPENAI_TRANSCRIBE_MODEL = "gpt-transcribe";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const MAX_REQUEST_BYTES = 30 * 1024 * 1024;
const MAX_SOURCE_CHARS = 90000;
const PROVIDER_TIMEOUT_MS = 55000;
const AUTH_TIMEOUT_MS = 12000;
const MAX_INSTRUCTION_CHARS = 12000;
const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

function timeoutSignal(ms) {
  return AbortSignal.timeout(ms);
}

async function fetchWithTimeout(url, options = {}, ms = PROVIDER_TIMEOUT_MS) {
  const headers = new Headers(options.headers || {});
  const response = await fetch(url, {
    ...options,
    headers,
    signal: options.signal || timeoutSignal(ms)
  });
  return response;
}

function safeText(value, max, fallback = "") {
  return typeof value === "string" ? value.slice(0, max) : fallback;
}

// Lectura acotada para cuerpos pequeños incluso sin Content-Length.
async function readBoundedText(request, maxBytes) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) { const e = new Error("La solicitud supera el tamaño permitido."); Object.assign(e,{status:413}); throw e; }
  if (!request.body) { const e = new Error("Cuerpo vacío."); Object.assign(e,{status:400}); throw e; }
  const reader=request.body.getReader(), chunks=[]; let total=0;
  try { while(true) { const {done,value}=await reader.read(); if(done)break; total+=value.byteLength; if(total>maxBytes){await reader.cancel();const e=new Error("La solicitud supera el tamaño permitido.");Object.assign(e,{status:413});throw e;} chunks.push(value); } }
  finally { try { reader.releaseLock(); } catch {} }
  const bytes=new Uint8Array(total); let offset=0; for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;} return new TextDecoder().decode(bytes);
}

function requestId() {
  return crypto.randomUUID ? crypto.randomUUID() : `msb-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function errorStatus(error) {
  const status = /** @type {any} */ (error)?.status;
  if (Number.isInteger(status) && status >= 400 && status <= 599) return status;
  const msg = String(error?.message || "");
  if (/configur|not configured|falta configurar/i.test(msg)) return 503;
  if (/supera el límite|too large/i.test(msg)) return 413;
  if (/no se recibió|JSON válido|no reconocido|inválid/i.test(msg)) return 400;
  return 502;
}

// ============================================================
// ORÍGENES AUTORIZADOS
// ============================================================

function isAllowedOrigin(origin, env = {}) {
  if (!origin) return false;
  const configured = String(env.MSB_ALLOWED_ORIGINS || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);
  if (origin === APP_ORIGIN || configured.includes(origin)) return true;

  // Permit only HTTPS Cloudflare Pages preview hosts for this exact project:
  // <branch-or-deployment>.<project>.pages.dev
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
    const suffix = ".mi-segundo-cerebro-2e2.pages.dev";
    return u.hostname.endsWith(suffix) &&
      u.hostname.length > suffix.length &&
      /^[a-z0-9-]+$/i.test(u.hostname.slice(0, -suffix.length));
  } catch {
    return false;
  }
}

// ============================================================
// CORS
// ============================================================

function corsHeaders(origin, env = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Vary": "Origin, Access-Control-Request-Method, Access-Control-Request-Headers"
  };

  if (origin && isAllowedOrigin(origin, env)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] =
      "GET, POST, HEAD, OPTIONS";

    headers["Access-Control-Allow-Headers"] =
      "Authorization, Content-Type, apikey, x-client-info, x-supabase-api-version";

    headers["Access-Control-Max-Age"] = "86400";
  }

  return headers;
}

function reply(data, status, origin, env = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(origin, env)
  });
}

function fail(message, status, origin, env = {}) {
  return reply(
    { ok: false, error: message },
    status,
    origin,
    env
  );
}

function bearerToken(request) {
  const authorization = request.headers.get("Authorization") || "";
  return authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
}

async function supabaseRpc(request, env, functionName, body) {
  const token = bearerToken(request);
  if (!token) throw new Error("Sesión no válida para verificar consumo.");
  const base = String(env.SUPABASE_URL || "").replace(/\/$/, "");
  if (!base || !env.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Falta configurar Supabase para el control de consumo.");
  }
  const response = await fetchWithTimeout(base + "/rest/v1/rpc/" + functionName, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + token
    },
    body: JSON.stringify(body)
  }, AUTH_TIMEOUT_MS);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || payload.error || "No se pudo validar el consumo en Supabase.");
    Object.assign(error, { status: response.status === 401 || response.status === 403 ? 401 : 503 });
    throw error;
  }
  return payload;
}

async function reserveAnalysis(request, env) {
  const result = await supabaseRpc(request, env, "msb_reserve_ai_usage", { p_action: "analysis" });
  if (!result?.allowed) {
    const error = new Error(
      "Alcanzaste tu límite mensual de " + (result?.limit ?? 10) +
      " análisis. Tu plan actual es " + (result?.plan || "free") + "."
    );
    Object.assign(error, { status: 429, quota: result });
    throw error;
  }
  return result;
}

async function finishAnalysis(request, env, reservation, status, provider = null, model = null) {
  if (!reservation?.usage_id) return;
  try {
    await supabaseRpc(request, env, "msb_finish_ai_usage", {
      p_usage_id: reservation.usage_id,
      p_status: status,
      p_provider: provider,
      p_model: model
    });
  } catch (error) {
    // El resultado de IA no se pierde por una falla secundaria al cerrar el contador.
    console.error("MSB usage finalization failed:", error?.message || error);
  }
}

// ============================================================
// AUTENTICACIÓN SUPABASE
// ============================================================

async function authenticate(request, env) {
  const authorization =
    request.headers.get("Authorization") || "";

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Inicia sesión en Mi Segundo Cerebro."
    };
  }

  if (
    !env.SUPABASE_URL ||
    !env.SUPABASE_PUBLISHABLE_KEY
  ) {
    return {
      ok: false,
      status: 503,
      error: "Falta configurar Supabase en Cloudflare."
    };
  }

  try {
    const response = await fetchWithTimeout(
      env.SUPABASE_URL.replace(/\/$/, "") +
        "/auth/v1/user",
      {
        headers: {
          apikey: env.SUPABASE_PUBLISHABLE_KEY,
          Authorization: "Bearer " + token
        }
      }, AUTH_TIMEOUT_MS);

    if (!response.ok) {
      return {
        ok: false,
        status: 401,
        error: "La sesión expiró. Vuelve a iniciar sesión."
      };
    }

    return {
      ok: true,
      user: await response.json()
    };

  } catch {
    return {
      ok: false,
      status: 503,
      error: "No se pudo verificar la sesión con Supabase."
    };
  }
}

// ============================================================
// PROCESAMIENTO DE JSON
// ============================================================

function parseModelJson(raw) {
  const text = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");

  if (start < 0 || end <= start) {
    throw new Error(
      "El modelo no devolvió un objeto JSON válido."
    );
  }

  return JSON.parse(text.slice(start, end + 1));
}

// ============================================================
// INSTRUCCIONES DE MSB INTELLIGENCE
// ============================================================

function systemInstruction(mode) {
  const common =
    "Eres MSB Intelligence, asistente académico. Utiliza únicamente la evidencia recibida. " +
    "No inventes fechas, horas, materias, tareas ni conceptos. Si un dato no está claro, " +
    "déjalo vacío y marca needs_review. Conserva cada actividad independiente. " +
    "Devuelve exclusivamente JSON válido, sin Markdown.";

  if (mode === "tasks" || mode === "voice_tasks") {
    return common +
      ' Devuelve {"tasks":[{"title":"","description":"","subject":"","due_date":"","due_time":"","task_type":"Tarea","needs_review":false}],"source_text":""}. ' +
      (mode === "voice_tasks"
        ? "Extrae compromisos académicos explícitos de la transcripción. No conviertas posibilidades en tareas."
        : "Extrae TODAS las actividades accionables independientes. Ignora menús, botones, anuncios y navegación.");
  }

  if (mode === "schedule") {
    return common +
      ' Devuelve {"classes":[{"day":"Lunes","name":"","start":"","end":"","code":"","section":"","building":"","room":"","modality":"","kind":"clase"}],"source_text":""}. ' +
      "Interpreta todas las tablas del horario: presencial, virtual y laboratorios. Expande Lu, Ma, Mi, Ju, Vi, Sa y Do. " +
      "Si una fila corresponde a varios días, crea un registro por día. Cada laboratorio es independiente. " +
      "Relaciona correctamente columnas y usa horas HH:MM de 24 horas.";
  }

  if (mode === "study") {
    return common +
      ' Devuelve {"title":"","outline":[{"heading":"","items":[""]}],"source_notes":[],"source_text":""}. ' +
      "Organiza solamente el contenido visible, conserva sus términos y no añadas conceptos externos.";
  }

  if (mode === "quiz") {
    return common +
      ' Devuelve {"title":"","questions":[{"question":"","options":["","","",""],"answer":"","explanation":""}],"source_notes":[]}. ' +
      "Crea preguntas sustentadas exclusivamente en la fuente. La respuesta debe coincidir exactamente con una opción.";
  }

  if (mode === "capture") {
    return common +
      ' Devuelve {"title":"","subject":"","destination":"library","summary":"","extracted_text":"","tasks":[{"title":"","subject":"","due_date":"","task_type":"Tarea","description":"","needs_review":false}],"schedule":[{"name":"","day":"","start":"","end":"","modality":"Por confirmar","needs_review":false}],"study_outline":[{"heading":"","items":[""]}],"needs_review":false}. ' +
      "destination debe ser tasks, study, agenda o library. Clasifica el documento completo; no fuerces tareas ni horarios cuando no existan. Conserva los datos desconocidos vacíos y marca needs_review. Devuelve extracted_text como resumen fiel, no como texto inventado.";
  }

  return common + ' Devuelve {"result":""}.';
}

// ============================================================
// VALIDACIÓN DE IMÁGENES
// ============================================================

function validateImages(body) {
  const images = Array.isArray(body.images)
    ? body.images
    : [];

  if (images.length > 10) {
    throw new Error(
      "Se permiten como máximo 10 imágenes por solicitud."
    );
  }

  for (const image of images) {
    if (
      !image ||
      ![
        "image/jpeg",
        "image/png",
        "image/webp"
      ].includes(image.mimeType) ||
      typeof image.data !== "string" ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(image.data)
    ) {
      throw new Error(
        "Imagen inválida. Usa JPG, PNG o WebP."
      );
    }

    if (
      image.data.length >
      Math.ceil(MAX_IMAGE_BYTES * 4 / 3)
    ) {
      throw new Error(
        "Una imagen supera el límite de 8 MB."
      );
    }
  }

  return images;
}

// ============================================================
// CONTENIDO PARA OPENAI VISION
// ============================================================

function openAIContent(
  mode,
  instruction,
  images,
  sourceText
) {
  /** @type {any[]} */
  const content = [{
    type: "text",
    text:
      systemInstruction(mode) +
      "\nINSTRUCCIÓN ADICIONAL:\n" +
      String(instruction || "")
  }];

  for (const image of images) {
    content.push({
      type: "image_url",
      image_url: {
        url:
          `data:${image.mimeType};base64,${image.data}`,
        detail: "high"
      }
    });
  }

  if (sourceText) {
    content.push({
      type: "text",
      text:
        "TEXTO DE LA FUENTE:\n" +
        sourceText.slice(0, MAX_SOURCE_CHARS)
    });
  }

  return content;
}

// ============================================================
// ANÁLISIS CON GEMINI
// ============================================================

async function analyzeGemini(
  body,
  env,
  mode,
  images,
  sourceText
) {
  if (!env.GEMINI_API_KEY) {
    throw new Error(
      "Falta configurar GEMINI_API_KEY."
    );
  }

  const model =
    env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

  /** @type {any[]} */
  const parts = [{
    text: String(body.instruction || "")
  }];

  for (const image of images) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.data
      }
    });
  }

  if (sourceText) {
    parts.push({
      text:
        "TEXTO DE LA FUENTE:\n" +
        sourceText.slice(0, MAX_SOURCE_CHARS)
    });
  }

  const response = await fetchWithTimeout(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: systemInstruction(mode)
          }]
        },
        contents: [{
          role: "user",
          parts
        }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      })
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data?.error?.message ||
      "Error de Gemini: " + response.status
    );

    Object.assign(error, { status: response.status });
    throw error;
  }

  const raw =
    data?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("") || "";

  return {
    result: parseModelJson(raw),
    provider: "gemini",
    model
  };
}

// ============================================================
// ANÁLISIS CON OPENAI
// ============================================================

async function analyzeOpenAI(
  body,
  env,
  mode,
  images,
  sourceText
) {
  if (!env.OPENAI_API_KEY) {
    throw new Error(
      "El respaldo OpenAI no está configurado."
    );
  }

  const model =
    env.OPENAI_VISION_MODEL ||
    DEFAULT_OPENAI_VISION_MODEL;

  const response = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.OPENAI_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: {
          type: "json_object"
        },
        messages: [
          {
            role: "system",
            content: systemInstruction(mode)
          },
          {
            role: "user",
            content: openAIContent(
              mode,
              body.instruction,
              images,
              sourceText
            )
          }
        ]
      })
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?.error?.message || "Error de OpenAI: " + response.status);
    Object.assign(error, { status: response.status >= 400 && response.status < 500 ? 502 : 503 });
    throw error;
  }

  return {
    result: parseModelJson(
      data?.choices?.[0]?.message?.content || ""
    ),
    provider: "openai",
    model
  };
}

// ============================================================
// FUNCIÓN GENERAL DE ANÁLISIS
// ============================================================

async function analyze(body, env) {
  const mode = String(body.mode || "tasks");
  if (!["tasks", "schedule", "study", "quiz", "capture", "voice_tasks"].includes(mode)) {
    throw new Error("Modo de análisis no reconocido.");
  }

  const images = validateImages(body);
  const sourceText = safeText(body.sourceText, 200000);
  body.instruction = safeText(body.instruction, MAX_INSTRUCTION_CHARS);
  if (!images.length && !sourceText) throw new Error("No se recibió imagen ni texto.");
  if (sourceText.length > 200000) throw new Error("El texto de origen supera el máximo permitido de 200,000 caracteres.");

  let geminiError = null;
  if (env.GEMINI_API_KEY) {
    try {
      return await analyzeGemini(body, env, mode, images, sourceText);
    } catch (error) {
      geminiError = error;
      console.warn("MSB Gemini analysis failed; trying configured fallback:", error?.message || error);
    }
  }

  if (env.OPENAI_API_KEY) {
    try {
      return { ...await analyzeOpenAI(body, env, mode, images, sourceText), fallback: !!geminiError };
    } catch (openAIError) {
      const combined = new Error(
        "No se pudo completar el análisis. Gemini: " + (geminiError?.message || "no configurado") +
        ". OpenAI: " + (openAIError?.message || "no configurado")
      );
      Object.assign(combined, { status: /** @type {any} */ (openAIError)?.status || /** @type {any} */ (geminiError)?.status });
      throw combined;
    }
  }

  if (geminiError) throw geminiError;
  throw new Error("No hay proveedor de IA configurado. Configura GEMINI_API_KEY u OPENAI_API_KEY.");
}

// ============================================================
// CONVERSIÓN DE BASE64 A BYTES
// ============================================================

function base64ToBytes(value) {
  const clean = String(value || "")
    .replace(
      /^data:audio\/[a-z0-9.+-]+;base64,/i,
      ""
    );

  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error(
      "El audio no tiene una codificación base64 válida."
    );
  }

  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

// ============================================================
// TRANSCRIPCIÓN CON GEMINI
// ============================================================

async function transcribeGemini(body, env) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Falta GEMINI_API_KEY.");
  }

  if (
    typeof body.data !== "string" ||
    !body.data
  ) {
    throw new Error("No se recibió el audio.");
  }

  if (
    body.data.length >
    Math.ceil(MAX_AUDIO_BYTES * 4 / 3)
  ) {
    throw new Error(
      "El audio supera el límite de 20 MB."
    );
  }

  const model =
    env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

  const mime = String(body.mimeType || "audio/webm").toLowerCase().split(";")[0].trim();
  const allowedAudio = new Set(["audio/webm", "audio/mp4", "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg", "audio/x-m4a"]);
  if (!allowedAudio.has(mime)) throw new Error("Formato de audio no admitido.");

  const response = await fetchWithTimeout(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            {
              text:
                "Transcribe literalmente en español el audio. " +
                "Conserva nombres, términos académicos, cifras y fechas. " +
                "No resumas ni inventes. " +
                "Marca [inaudible] cuando corresponda. " +
                "Devuelve únicamente la transcripción."
            },
            {
              inlineData: {
                mimeType: mime,
                data: body.data
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.1
        }
      })
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data?.error?.message ||
      "Error de transcripción Gemini."
    );

    Object.assign(error, { status: response.status });
    throw error;
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim() || "";

  if (!text) {
    throw new Error(
      "Gemini no devolvió una transcripción."
    );
  }

  return {
    text,
    model,
    language: "es",
    provider: "gemini"
  };
}

// ============================================================
// TRANSCRIPCIÓN CON OPENAI
// ============================================================

async function transcribeOpenAI(body, env) {
  if (!env.OPENAI_API_KEY) {
    throw new Error(
      "El respaldo OpenAI no está configurado."
    );
  }

  if (
    typeof body.data !== "string" ||
    !body.data
  ) {
    throw new Error("No se recibió el audio.");
  }

  if (
    body.data.length >
    Math.ceil(MAX_AUDIO_BYTES * 4 / 3)
  ) {
    throw new Error(
      "El audio supera el límite de 20 MB."
    );
  }

  const mime = String(body.mimeType || "audio/webm").toLowerCase().split(";")[0].trim();
  const extensions = {
    "audio/webm": "webm",
    "audio/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/ogg": "ogg",
    "audio/x-m4a": "m4a"
  };

  const bytes = base64ToBytes(body.data);

  const model =
    env.OPENAI_TRANSCRIBE_MODEL ||
    DEFAULT_OPENAI_TRANSCRIBE_MODEL;

  const form = new FormData();

  form.append(
    "file",
    new Blob([bytes], { type: mime }),
    "msb-recording." +
      (extensions[mime] || "webm")
  );

  form.append("model", model);
  form.append("response_format", "json");
  if (model === "gpt-transcribe") {
    form.append("languages[]", "es");
    form.append("prompt", "Audio de una clase o conversación universitaria en español. Conserva términos académicos, nombres propios, cifras y fechas.");
  } else {
    form.append("language", "es");
  }

  const response = await fetchWithTimeout(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.OPENAI_API_KEY
      },
      body: form
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?

--- TRUNCATED ---
Response was ~11,286 tokens (limit: 6,000). Use more specific queries to reduce response size.