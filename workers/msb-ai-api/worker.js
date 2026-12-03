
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

// Valida Base64 canónico y calcula el tamaño binario antes de enviar datos a proveedores.
function base64ByteLength(value) {
  if (typeof value !== "string" || !value || value.length % 4 !== 0 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error("La codificación base64 no es válida.");
  }
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length / 4) * 3 - padding;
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
      typeof image.data !== "string"
    ) {
      throw new Error(
        "Imagen inválida. Usa JPG, PNG o WebP."
      );
    }

    if (base64ByteLength(image.data) > MAX_IMAGE_BYTES) {
      throw new Error("Una imagen supera el límite de 8 MB.");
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

  if (base64ByteLength(body.data) > MAX_AUDIO_BYTES) {
    throw new Error("El audio supera el límite de 20 MB.");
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

  if (base64ByteLength(body.data) > MAX_AUDIO_BYTES) {
    throw new Error("El audio supera el límite de 20 MB.");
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
    const error = new Error(data?.error?.message || "Error de transcripción OpenAI: " + response.status);
    Object.assign(error, { status: response.status >= 400 && response.status < 500 ? 502 : 503 });
    throw error;
  }

  if (!data.text) {
    throw new Error(
      "OpenAI no devolvió una transcripción."
    );
  }

  return {
    text: data.text,
    model,
    language: "es",
    provider: "openai"
  };
}

// ============================================================
// TRANSCRIPCIÓN CON RESPALDO
// ============================================================

async function transcribe(body, env) {
  let geminiError = null;

  if (env.GEMINI_API_KEY) {
    try {
      return await transcribeGemini(body, env);

    } catch (error) {
      geminiError = error;
    }
  }

  if (env.OPENAI_API_KEY) {
    try {
      return { ...await transcribeOpenAI(body, env), fallback: !!geminiError };
    } catch (openAIError) {
      const combined = new Error("No se pudo transcribir. Gemini: " + (geminiError?.message || "no configurado") + ". OpenAI: " + (openAIError?.message || "no configurado"));
      Object.assign(combined, { status: /** @type {any} */ (openAIError)?.status || /** @type {any} */ (geminiError)?.status || 502 });
      throw combined;
    }
  }
  if (geminiError) throw geminiError;
  throw new Error("No hay proveedor de transcripción configurado.");
}


// Supabase Storage borra objetos por ruta exacta: se listan recursivamente bajo <userId>/.
async function listStoragePaths(base, headers, bucket, prefix, depth = 0) {
  if (depth > 6) throw new Error("Storage folder nesting exceeds the safe deletion limit");
  const paths = [];
  for (let offset = 0; ; offset += 100) {
    const response = await fetchWithTimeout(base + "/storage/v1/object/list/" + bucket, {
      method: "POST", headers,
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } })
    }, AUTH_TIMEOUT_MS);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error("Invalid Storage listing response");
    if (!items.length) break;
    for (const item of items) {
      if (typeof item?.name !== "string" || !item.name.trim() ||
          item.name === "." || item.name === ".." ||
          item.name.includes("/") || item.name.includes("\\")) {
        throw new Error("Invalid Storage item name");
      }
      const full = prefix + "/" + item.name;
      if (item.id === null || item.id === undefined) paths.push(...await listStoragePaths(base, headers, bucket, full, depth + 1));
      else paths.push(full);
    }
    if (items.length < 100) break;
  }
  return paths;
}

async function deleteUserAccountData(userId, env) {
  const base = String(env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !serviceKey) {
    const error = new Error("La eliminación de cuentas aún no está habilitada: falta configurar el secreto SUPABASE_SERVICE_ROLE_KEY en Cloudflare.");
    Object.assign(error, { status: 503 });
    throw error;
  }

  const adminHeaders = { apikey: serviceKey, "Content-Type": "application/json" };
  if (!serviceKey.startsWith("sb_secret_")) adminHeaders.Authorization = "Bearer " + serviceKey;

  // Preserve the last owner: transfer ownership before deleting this account.
  const ownerCheck = await fetchWithTimeout(
    base + "/rest/v1/msb_admins?select=user_id&role=eq.owner",
    { headers: adminHeaders }, AUTH_TIMEOUT_MS
  );
  if (!ownerCheck.ok) throw Object.assign(new Error("No se pudo verificar la propiedad administrativa; la cuenta se conserva."), { status: 503 });
  const owners = await ownerCheck.json();
  if (!Array.isArray(owners)) throw Object.assign(new Error("Respuesta inválida al verificar propietarios; la cuenta se conserva."), { status: 503 });
  if (owners.some(owner => owner?.user_id === userId) && owners.length <= 1) {
    throw Object.assign(new Error("No puedes eliminar la única cuenta propietaria. Transfiere la propiedad a otro administrador primero."), { status: 409 });
  }

  // Inventario de tablas contrastado con el esquema Supabase auditado.
  const tables = [
    { name: "attachments", column: "user_id" },
    { name: "voice_recordings", column: "user_id" },
    { name: "msb_voice_transcripts", column: "user_id" },
    { name: "msb_files", column: "user_id" },
    { name: "msb_quizzes", column: "user_id" },
    { name: "class_schedule", column: "user_id" },
    { name: "study_sessions", column: "user_id" },
    { name: "study_topics", column: "user_id" },
    { name: "tasks", column: "user_id" },
    { name: "msb_user_state", column: "user_id" },
    { name: "msb_ai_usage_events", column: "user_id" },
    { name: "msb_user_entitlements", column: "user_id" },
    { name: "msb_admins", column: "user_id" },
    { name: "msb_telemetry_events", column: "user_id" },
    { name: "msb_telemetry_rate_limits", column: "user_id" },
    { name: "subjects", column: "user_id" },
    { name: "profiles", column: "id" }
  ];

  const deletedTables = [];
  for (const table of tables) {
    const endpoint = base + "/rest/v1/" + table.name +
      "?" + table.column + "=eq." + encodeURIComponent(userId);
    const response = await fetchWithTimeout(endpoint, {
      method: "DELETE",
      headers: { ...adminHeaders, Prefer: "return=minimal" }
    }, AUTH_TIMEOUT_MS);

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      const error = new Error(
        "No se pudo limpiar " + table.name + " (columna " + table.column + "). " +
        detail.slice(0, 260) +
        " La identidad se conserva para permitir revisar y reintentar la limpieza."
      );
      Object.assign(error, { status: 503, deletedTables });
      throw error;
    }
    deletedTables.push(table.name);
  }

  for (const bucket of ["msb-files", "voice-recordings"]) {
    let paths;
    try {
      paths = await listStoragePaths(base, adminHeaders, bucket, userId);
    } catch (listError) {
      const error = new Error("No se pudieron listar los archivos de " + bucket + ". " +
        String(listError?.message || "").slice(0, 200) + " La identidad se conserva para reintentar la limpieza.");
      Object.assign(error, { status: 503, deletedTables });
      throw error;
    }
    for (let i = 0; i < paths.length; i += 100) {
      const response = await fetchWithTimeout(
        base + "/storage/v1/object/" + bucket,
        { method: "DELETE", headers: adminHeaders, body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }) },
        AUTH_TIMEOUT_MS
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        const error = new Error("No se pudieron eliminar los archivos de " + bucket + ". " +
          detail.slice(0, 260) + " La identidad se conserva para reintentar la limpieza.");
        Object.assign(error, { status: 503, deletedTables });
        throw error;
      }
    }
  }

  // El usuario de Auth se elimina al final, nunca antes de limpiar sus datos.
  const authResponse = await fetchWithTimeout(
    base + "/auth/v1/admin/users/" + encodeURIComponent(userId),
    { method: "DELETE", headers: adminHeaders },
    AUTH_TIMEOUT_MS
  );
  if (!authResponse.ok) {
    const detail = await authResponse.text().catch(() => "");
    const error = new Error("Los datos se limpiaron, pero Supabase no pudo eliminar la identidad. " + detail.slice(0, 260));
    Object.assign(error, { status: 503, deletedTables });
    throw error;
  }
  return { deleted: true, deletedTables };
}

// ============================================================
// MSB 7.0 — ADMINISTRACIÓN Y TELEMETRÍA
// SUPABASE_SERVICE_ROLE_KEY debe existir únicamente como Secret del Worker.
// ============================================================
async function adminRest(env, path, options={}) {
  const key=String(env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
  if(!key) throw Object.assign(new Error("Falta configurar el secreto SUPABASE_SERVICE_ROLE_KEY."),{status:503});
  const url=String(env.SUPABASE_URL||"").replace(/\/$/,"")+"/rest/v1/"+path;
  // Las claves sb_secret_* son opacas, no JWT: deben ir en apikey y NO en Bearer.
  const headers={apikey:key,"Content-Type":"application/json",...(options.headers||{})};
  if(!key.startsWith("sb_secret_")) headers.Authorization="Bearer "+key;
  return fetchWithTimeout(url,{...options,headers},AUTH_TIMEOUT_MS);
}
async function requireMSBAdmin(user,env){
  const r=await adminRest(env,"msb_admins?select=role&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  if(!r.ok) throw Object.assign(new Error("No se pudo verificar el rol administrativo."),{status:503});
  const rows=await r.json();
  const role=Array.isArray(rows)?rows[0]?.role:null;
  return ["owner","admin"].includes(role) ? role : null;
}
async function handleMSBTelemetry(request,auth,env,origin){
  let raw="";
  try { raw = await readBoundedText(request, 8192); }
  catch (e) { return fail(e.message || "Evento demasiado grande.", e.status || 400, origin, env); }
  let b={};try{b=JSON.parse(raw);}catch{return fail("JSON inválido.",400,origin,env);}
  const allowed=new Set(["session_start","js_error","unhandled_rejection","api_error","sync_error","performance"]);
  if(!allowed.has(b.event_type))return fail("Tipo de evento no permitido.",400,origin,env);
  const sev=new Set(["info","warning","error","critical"]);
  const row={user_id:auth.user.id,event_type:b.event_type,severity:sev.has(b.severity)?b.severity:"error",module:safeText(b.module,40,"app").replace(/[^a-z0-9_-]/gi,""),app_version:"7.0-preview",route:safeText(b.route,120,"/").replace(/[^a-z0-9/_?&=.-]/g,""),http_status:Number.isInteger(b.http_status)?Math.max(100,Math.min(599,b.http_status)):null,duration_ms:Number.isInteger(b.duration_ms)?Math.max(0,Math.min(120000,b.duration_ms)):null};
  // Límite atómico por usuario/minuto mediante PostgreSQL.
  const rate=await adminRest(env,"rpc/msb_consume_telemetry_rate_limit",{method:"POST",body:JSON.stringify({p_user_id:auth.user.id,p_limit:20})});
  if(!rate.ok)return fail("No se pudo verificar el límite de telemetría.",503,origin,env);
  const rateResult=await rate.json().catch(()=>null);
  if(rateResult!==true)return fail("Límite de telemetría alcanzado.",429,origin,env);
  const ins=await adminRest(env,"msb_telemetry_events",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(row)});
  if(!ins.ok)return fail("No se pudo registrar el evento técnico.",503,origin,env);
  return reply({ok:true},202,origin,env);
}
async function handleMSBAdminStats(auth,env,origin){
  let adminRole=null;
  try{adminRole=await requireMSBAdmin(auth.user,env);}catch(e){return fail(e.message,e.status||503,origin,env);}
  if(!adminRole)return fail("Acceso administrativo no autorizado.",403,origin,env);
  try{
    const since=new Date(Date.now()-30*86400000).toISOString();
    const r=await adminRest(env,"rpc/msb_admin_dashboard_metrics",{method:"POST",body:JSON.stringify({p_since:since})});
    if(!r.ok){const detail=await r.text().catch(()=>"");throw new Error("Falló la consulta agregada del tablero. "+detail.slice(0,180));}
    const data=await r.json();
    if(!data||typeof data!=="object"||!data.metrics)throw new Error("La respuesta del tablero no tiene el formato esperado.");
    return reply({ok:true,admin_role:adminRole,generated_at:new Date().toISOString(),metrics:data.metrics,ai_by_provider:Array.isArray(data.ai_by_provider)?data.ai_by_provider:[],ai_by_model:Array.isArray(data.ai_by_model)?data.ai_by_model:[],recent_events:Array.isArray(data.recent_events)?data.recent_events:[]},200,origin,env);
  }catch(e){return fail(e.message||"No se pudo construir el resumen administrativo.",503,origin,env);}
}

// ============================================================
// CONTROLADOR PRINCIPAL
// ============================================================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin =
      request.headers.get("Origin") || "";

    // --------------------------------------------------------
    // RUTA PÚBLICA DE DIAGNÓSTICO
    // No expone datos ni permite operaciones de IA.
    // Se procesa antes del filtro CORS para permitir pruebas
    // desde el panel HTTP de Cloudflare.
    // --------------------------------------------------------

    if (
      url.pathname === "/" &&
      (
        request.method === "GET" ||
        request.method === "HEAD"
      )
    ) {
      const response = reply({
        ok: true,
        service: "MSB AI API",
        status: "online",
      }, 200, origin, env);

      if (request.method === "HEAD") {
        return new Response(null, {
          status: response.status,
          headers: response.headers
        });
      }

      return response;
    }

    // --------------------------------------------------------
    // HEALTH PÚBLICO
    // Devuelve únicamente estado básico; no revela secretos,
    // proveedores, configuración ni datos de usuarios.
    // --------------------------------------------------------
    if (
      url.pathname === "/health" &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      // Diagnóstico mínimo: no revela proveedores ni configuración interna.
      const health = { ok: true, service: "MSB API", status: "online" };
      const response = reply(health, 200, origin, env);

      if (request.method === "HEAD") {
        return new Response(null, {
          status: response.status,
          headers: response.headers
        });
      }
      return response;
    }

    // --------------------------------------------------------
    // PRE-FLIGHT CORS
    // --------------------------------------------------------

    if (request.method === "OPTIONS") {
      if (
        origin &&
        !isAllowedOrigin(origin, env)
      ) {
        return new Response(null, {
          status: 403,
          headers: {
            "Vary": "Origin"
          }
        });
      }

      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin, env)
      });
    }

    // --------------------------------------------------------
    // VALIDACIÓN DEL ORIGEN PARA LAS RUTAS DE API
    // --------------------------------------------------------

    if (
      origin &&
      !isAllowedOrigin(origin, env)
    ) {
      return fail(
        "Origen no autorizado.",
        403,
        "",
        env
      );
    }

    // --------------------------------------------------------
    // VALIDACIÓN DEL MÉTODO
    // --------------------------------------------------------

    const isAdminStats = url.pathname === "/admin/stats" && request.method === "GET";
    const isTelemetry = url.pathname === "/telemetry" && request.method === "POST";
    if ((url.pathname === "/admin/stats" && request.method !== "GET") ||
        (url.pathname !== "/admin/stats" && request.method !== "POST")) {
      return fail("Método no permitido.",405,origin,env);
    }

    // --------------------------------------------------------
    // RUTAS DISPONIBLES
    // --------------------------------------------------------

    const allowedPaths = ["/analyze","/transcribe","/v1/images/extract","/v1/study/generate","/account/delete","/admin/stats","/telemetry"];

    if (!allowedPaths.includes(url.pathname)) {
      return fail(
        "Ruta no encontrada.",
        404,
        origin,
        env
      );
    }

    // --------------------------------------------------------
    // AUTENTICACIÓN OBLIGATORIA
    // --------------------------------------------------------

    const auth = await authenticate(request, env);

    if (!auth.ok) {
      return fail(
        auth.error,
        auth.status,
        origin,
        env
      );
    }


    if (url.pathname === "/admin/stats") return handleMSBAdminStats(auth,env,origin);
    if (url.pathname === "/telemetry") {
      if (!String(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) return fail("Content-Type debe ser application/json.",415,origin,env);
      return handleMSBTelemetry(request,auth,env,origin);
    }

    if (url.pathname === "/account/delete") {
      if (request.method !== "POST") return fail("Método no permitido.", 405, origin, env);
      if (!String(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) return fail("Content-Type debe ser application/json.",415,origin,env);
      let confirmation = {};
      try { confirmation = JSON.parse(await readBoundedText(request,8192)); }
      catch (e) { return fail(e.status===413?"La solicitud supera el tamaño permitido.":"JSON de confirmación inválido.",e.status||400,origin,env); }
      if (confirmation?.confirm !== true) return fail("La solicitud debe incluir confirm: true.", 400, origin, env);
      try {
        const result = await deleteUserAccountData(auth.user.id, env);
        return reply({
          ok: true,
          message: "Cuenta y datos asociados eliminados.",
          deletedTableCount: result.deletedTables.length,
          deletedTables: result.deletedTables
        }, 200, origin, env);
      } catch (error) {
        return reply({
          ok: false,
          error: error.message || "No se pudo eliminar la cuenta.",
          deletedTables: Array.isArray(error.deletedTables) ? error.deletedTables : []
        }, error.status || 503, origin, env);
      }
    }

    if (!String(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
      return fail("Content-Type debe ser application/json.", 415, origin, env);
    }

    // --------------------------------------------------------
    // LÍMITE DE TAMAÑO
    // --------------------------------------------------------

    const contentLength = Number(
      request.headers.get("Content-Length") || 0
    );

    if (contentLength > MAX_REQUEST_BYTES) {
      return fail(
        "La solicitud supera el límite permitido de 30 MB.",
        413,
        origin,
        env
      );
    }

    // --------------------------------------------------------
    // LECTURA DEL CUERPO CON LÍMITE REAL
    // --------------------------------------------------------

    let rawBody;

    try {
      if (!request.body) {
        throw new Error("Cuerpo vacío.");
      }

      const reader = request.body.getReader();
      const chunks = [];
      let total = 0;

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        total += value.byteLength;

        if (total > MAX_REQUEST_BYTES) {
          await reader.cancel();

          return fail(
            "La solicitud supera el límite permitido de 30 MB.",
            413,
            origin,
            env
          );
        }

        chunks.push(value);
      }

      const bytes = new Uint8Array(total);
      let offset = 0;

      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }

      rawBody = new TextDecoder().decode(bytes);

    } catch (error) {
      if (error?.message?.includes("30 MB")) {
        return fail(
          error.message,
          413,
          origin,
          env
        );
      }

      return fail(
        "No se pudo leer el cuerpo de la solicitud.",
        400,
        origin,
        env
      );
    }

    // --------------------------------------------------------
    // VALIDACIÓN JSON
    // --------------------------------------------------------

    let body;

    try {
      body = JSON.parse(rawBody);

    } catch {
      return fail(
        "El cuerpo debe ser JSON válido.",
        400,
        origin,
        env
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return fail(
        "La solicitud debe contener un objeto JSON.",
        400,
        origin,
        env
      );
    }

    // --------------------------------------------------------
    // EJECUCIÓN DE FUNCIONES — RESERVA Y CIERRE DE CUOTA
    // Tanto análisis como transcripción consumen un análisis mensual.
    // La reserva es atómica en Supabase para evitar superar la cuota.
    // --------------------------------------------------------

    const rid = requestId();
    let reservation = null;
    let providerResult = null;
    try {
      if (url.pathname === "/v1/images/extract") body.mode = "tasks";
      if (url.pathname === "/v1/study/generate") body.mode = "study";

      if (url.pathname === "/transcribe") {
        reservation = await reserveAnalysis(request, env);
        providerResult = await transcribe(body, env);
        await finishAnalysis(request, env, reservation, "completed", providerResult.provider, providerResult.model);
        return reply({ ok: true, ...providerResult, requestId: rid, usage: {
          used: reservation.used, limit: reservation.limit,
          remaining: reservation.remaining, plan: reservation.plan
        } }, 200, origin, env);
      }

      reservation = await reserveAnalysis(request, env);
      providerResult = await analyze(body, env);
      await finishAnalysis(request, env, reservation, "completed", providerResult.provider, providerResult.model);

      return reply({
        ok: true,
        result: providerResult.result,
        provider: providerResult.provider,
        model: providerResult.model,
        fallback: !!providerResult.fallback,
        requestId: rid,
        usage: {
          used: reservation.used,
          limit: reservation.limit,
          remaining: reservation.remaining,
          plan: reservation.plan
        }
      }, 200, origin, env);

    } catch (error) {
      if (reservation) await finishAnalysis(request, env, reservation, "failed");
      const message = error?.message || "Error procesando la solicitud.";
      const status = errorStatus(error);
      console.error("MSB request failed", { requestId: rid, path: url.pathname, status, message: message.slice(0, 300) });
      const response = { ok: false, error: message, requestId: rid };
      const quota = /** @type {any} */ (error)?.quota;
      if (quota) response.quota = quota;
      return reply(response, status, origin, env);
    }
  }
};