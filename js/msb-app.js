

let msbActionResolver=null;
function openMSBActionDialog(message,mode="alert"){
 const dialog=document.getElementById("msbActionDialog"),title=document.getElementById("msbActionTitle"),text=document.getElementById("msbActionMessage"),cancel=document.getElementById("msbActionCancel"),accept=document.getElementById("msbActionAccept");
 if(!dialog||!title||!text||!cancel||!accept){console.warn(String(message??""));return mode==="confirm"?Promise.resolve(false):undefined;}
 if(msbActionResolver){msbActionResolver(false);msbActionResolver=null;}
 title.textContent=mode==="confirm"?"¿Confirmas esta acción?":"Aviso";text.textContent=String(message??"");
 cancel.style.display=mode==="confirm"?"":"none";accept.textContent=mode==="confirm"?"Sí, continuar":"Entendido";
 dialog.classList.add("open");accept.focus();
 return new Promise(resolve=>{msbActionResolver=resolve;});
}
function closeMSBActionDialog(result){document.getElementById("msbActionDialog")?.classList.remove("open");const done=msbActionResolver;msbActionResolver=null;if(done)done(!!result);}
function msbAlert(message){return openMSBActionDialog(message,"alert");}
function msbConfirm(message){return openMSBActionDialog(message,"confirm");}
document.getElementById("msbActionAccept")?.addEventListener("click",()=>closeMSBActionDialog(true));
document.getElementById("msbActionCancel")?.addEventListener("click",()=>closeMSBActionDialog(false));
document.getElementById("msbActionDialog")?.addEventListener("click",e=>{if(e.target.id==="msbActionDialog")closeMSBActionDialog(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("msbActionDialog")?.classList.contains("open"))closeMSBActionDialog(false);});

const SUPABASE_URL = "https://wgkduvgciqzbvsvwxbvo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bJ0-DjlHOuJkM-u2lGFYgw_JBCuVwF0";
const cloudClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
let cloudUser = null;
let activeLocalUserId = null;
let cloudSessionRefreshGeneration = 0;
let msbAccountContextGeneration = 0;
let msb7AdminAuthorizedUserId = null;
const cloudStatus = (label, ok=false) => {
  const el = document.getElementById("cloudStatus");
  if (!el) return;
  el.textContent = label;
  el.className = ok ? "pill" : "pill amber";
};
const cloudMessage = (message) => { const el=document.getElementById("cloudHint"); if(el) el.textContent=message; };
async function ensureCloudProfile(user = cloudUser) {
  if (!cloudClient || !user?.id) return { ok: false, skipped: true };
  // Solo se llama cuando Supabase ya entregó una sesión autenticada.
  // ignoreDuplicates evita sobrescribir el nombre existente del perfil.
  const displayName = String(user.user_metadata?.full_name || "").trim() || null;
  const { error } = await cloudClient.from("profiles").upsert(
    { id: user.id, display_name: displayName },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (error) throw new Error("No se pudo verificar tu perfil en la nube: " + error.message);
  return { ok: true };
}

function msbClearAccountTransientState() {
  // Limpia solo memoria y formularios; nunca elimina las copias persistentes de ninguna cuenta.
  if(typeof msbOcrReviewContext!=="undefined")msbOcrReviewContext=null;
  if(typeof msbVoiceReviewContext!=="undefined")msbVoiceReviewContext=null;
  if(typeof msbScheduleReviewContext!=="undefined")msbScheduleReviewContext=null;
  if(typeof msbStudyReviewContext!=="undefined")msbStudyReviewContext=null;
  msbRecordingGeneration++;
  if(typeof msbRecordingObjectUrls!=="undefined"){for(const url of msbRecordingObjectUrls)URL.revokeObjectURL(url);msbRecordingObjectUrls.clear();}
  if(typeof selectedTaskIds!=="undefined")selectedTaskIds.clear();
  if(typeof evidenceSelectionGeneration!=="undefined")evidenceSelectionGeneration++;
  if(typeof evidenceData!=="undefined")evidenceData=null;
  if(typeof evidenceName!=="undefined")evidenceName="";
  for(const id of ["addTask","saveOriginalFiles","saveMasterContent"]){const button=document.getElementById(id);if(button)button.disabled=false;}
  if (recorder && recorder.state !== "inactive") {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    try { recorder.stop(); } catch {}
  }
  stream?.getTracks().forEach(track => track.stop());
  recorder = null; stream = null; chunks = []; marks = []; startedAt = 0;
  const recordingStatus = document.getElementById("recordStatus");
  if (recordingStatus) recordingStatus.textContent = "Grabación detenida por cambio de cuenta. No se guardó en otra cuenta.";
  const recordStartButton = document.getElementById("recordStart");
  const recordStopButton = document.getElementById("recordStop");
  const markImportantButton = document.getElementById("markImportant");
  if (recordStartButton) recordStartButton.disabled = false;
  if (recordStopButton) recordStopButton.disabled = true;
  if (markImportantButton) markImportantButton.disabled = true;
  quizzes = [];
  quizDraftQuestions = [];
  msbQuizGenerationContext=null;
  if(document.getElementById("generateQuizAI"))document.getElementById("generateQuizAI").disabled=false;
  document.getElementById("quizProgressPanel")?.classList.add("hidden");
  masterSelectedFiles = [];
  masterAnalysis = null;
  if(typeof masterSelectionGeneration!=="undefined")masterSelectionGeneration++;
  for(const id of ["analyzeMasterFiles","saveOriginalFiles","saveMasterContent"]){const button=document.getElementById(id);if(button)button.disabled=true;}
  studySelectedFiles = [];
  if(typeof studySelectionGeneration!=="undefined")studySelectionGeneration++;
  scheduleRowsDraft = [];
  if(typeof scheduleSelectionGeneration!=="undefined")scheduleSelectionGeneration++;
  ocrSelectedFile = null;
  if(typeof ocrEvidenceSelectionGeneration!=="undefined")ocrEvidenceSelectionGeneration++;
  if(typeof ocrPreviewUrl!=="undefined"&&ocrPreviewUrl){URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl=null;}
  ocrEvidenceData = null;
  scheduleImageFile = null;
  if(typeof schedulePreviewUrl!=="undefined"&&schedulePreviewUrl){URL.revokeObjectURL(schedulePreviewUrl);schedulePreviewUrl=null;}
  window.msbStudySourceText = "";
  window.msbCloudRecordingsCache = [];
  msb7AdminAuthorizedUserId = null;

  for (const id of ["masterFiles","masterDestination","studyFiles","studyCamera","voiceTranscript","voiceClassName","voiceTranscriptSearch","studyOutlineText","subject","topic","masterTitle","masterSubject","masterExtract","ocrImage","ocrCamera","ocrRawText","scheduleImage","scheduleCamera","existingAudio","cloudFullName","cloudEmail","cloudPassword","cloudPasswordConfirm","recoveryPassword","recoveryPasswordConfirm","profileFullName","taskName","taskSubject","taskDate","taskDueTime","taskType","taskEvidence","taskCamera","className","classType","classStart","classEnd","quizTitle","quizSubject","manualQuestion","manualOptions","manualCorrect","manualExplanation","msbBackupFile"]) {
    const el = document.getElementById(id);
    if (el && "value" in el) el.value = "";
  }
  for (const id of ["masterReview","studyOutlineReview","scheduleReview","ocrReview","ocrProgressWrap"]) document.getElementById(id)?.classList.add("hidden");
  document.getElementById("voiceTaskReview")?.replaceChildren();
  const masterLibrary=document.getElementById("masterLibrary");if(masterLibrary){masterLibrary.replaceChildren();masterLibrary.textContent="Inicia sesión para ver tus archivos guardados.";}
  const libraryCount=document.getElementById("masterLibraryCount");if(libraryCount)libraryCount.textContent="0 archivos";
  const savedTranscripts=document.getElementById("savedVoiceTranscripts");if(savedTranscripts){savedTranscripts.replaceChildren();savedTranscripts.textContent="Inicia sesión para ver tus transcripciones guardadas.";}
  const cloudUserLabel=document.getElementById("cloudUser");if(cloudUserLabel)cloudUserLabel.textContent="";
  const profileSaved=document.getElementById("profileNameSaved");if(profileSaved)profileSaved.classList.add("hidden");
  const profileEditor=document.getElementById("profileNameEditor");if(profileEditor)profileEditor.classList.remove("hidden");
  const profileLabel=document.getElementById("profileNameLabel");if(profileLabel)profileLabel.textContent="";
  const profileAvatar=document.getElementById("profileAvatar");if(profileAvatar)profileAvatar.textContent="MS";
  const profileStatus=document.getElementById("profileStatus");if(profileStatus)profileStatus.textContent="";
  document.querySelectorAll('#classDaysGroup input[name="classDays"]').forEach(input=>{input.checked=false;});
  for (const id of ["evidencePreview","ocrPreview","ocrTaskList","ocrConfidence","schedulePreview","scheduleRows","markers","recordings"]) {
    const el = document.getElementById(id);
    if (el) el.replaceChildren();
  }
  const textDefaults = {
    masterFileInfo: "Aún no has seleccionado archivos.",
    studyFileInfo: "Ninguna imagen seleccionada.",
    masterStatus: "Inicia sesión para consultar tu biblioteca.",
    masterSummary: "",
    masterRouteHint: "",
    quizAIStatus: "",
    studyAIStatus: "",
    ocrStatus: "Selecciona una imagen para comenzar.",
    scheduleProgress: "",
    savedVoiceTranscripts: "Inicia sesión para consultar tus transcripciones.",
    cloudRecordings: "Inicia sesión para consultar tus grabaciones.",
    railVoiceClasses: "",
    railVoiceTranscriptCount: "0",
    masterLibrary: "Inicia sesión para consultar tus archivos.",
    masterLibraryCount: "0 archivos"
  };
  for (const [id,value] of Object.entries(textDefaults)) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }
  for (const id of ["msbAdminNav","msbAdmin"]) document.getElementById(id)?.classList.add("hidden");
  for (const id of ["admUsers","admActive","admErrors","admCritical","admAiTotal","admAiCompleted","admAiFailed","admAiPending"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = "—";
  }
  const adminStatus = document.getElementById("admStatus");
  if (adminStatus) adminStatus.textContent = "Sin autorización administrativa para esta sesión.";
  for (const id of ["admServices","admProviders","admModels","admIncidents"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = "Sin consultar.";
  }
  if (typeof renderQuizList === "function") renderQuizList();
  if (typeof renderQuizDraft === "function") renderQuizDraft();
  if (document.getElementById("msbAdmin")?.classList.contains("active")) showTab("home");
  renderVoiceRail();
}

async function cloudRefreshSession() {
  const refreshGeneration = ++cloudSessionRefreshGeneration;
  if (!cloudClient) { cloudStatus("SDK no cargó"); cloudMessage("No se pudo cargar la biblioteca de conexión. Revisa tu internet y vuelve a abrir el archivo."); return; }
  const { data, error } = await cloudClient.auth.getSession();
  if (refreshGeneration !== cloudSessionRefreshGeneration) return;
  if (error) { cloudMessage(error.message); return; }
  const previousUserId = cloudUser?.id || null;
  const nextUser = data.session?.user || null;
  cloudUser = nextUser;
  const nextUserId = nextUser?.id || null;
  if (previousUserId && previousUserId !== nextUserId) {
    clearTimeout(cloudSyncTimer);
    cloudSyncQueued = false;
    if (taskRealtimeChannel) { cloudClient.removeChannel(taskRealtimeChannel); taskRealtimeChannel = null; }
  }
  if (nextUserId !== activeLocalUserId) {
    msbAccountContextGeneration++;
    msbClearAccountTransientState();
    activeLocalUserId = nextUserId;
    if (nextUserId) {
      tasks = read("msb_tasks", []);
      classes = read("msb_classes", []);
      topics = read("msb_topics", []);
      quizzes = read("msb_quizzes", []);
      if (typeof renderQuizList === "function") renderQuizList();
      if (typeof renderQuizDraft === "function") renderQuizDraft();
      tasks.forEach(getTaskUid);
      if(!write("msb_tasks", tasks)){cloudStatus("Error de guardado local");cloudMessage("No se pudieron guardar los identificadores de tus tareas en este dispositivo. La sincronización no se marcará como completa hasta recuperar el guardado.");}
      renderTasks();
      renderClasses();
      renderTopics();
      if (typeof renderMSBLibrary === "function") renderMSBLibrary();
    } else {
      tasks = [];
      classes = [];
      topics = [];
      quizzes = [];
      if (typeof renderQuizList === "function") renderQuizList();
      renderTasks();
      renderClasses();
      renderTopics();
    }
  }
  document.body.classList.toggle("authenticated", !!cloudUser);
  const gateMessage = document.getElementById("authMessage");
  if (gateMessage && cloudUser) gateMessage.textContent = "Sesión iniciada correctamente.";
  document.getElementById("cloudAuth").classList.toggle("hidden", !!cloudUser);
  document.getElementById("cloudLogged").classList.toggle("hidden", !cloudUser);
  if (cloudUser) {
    const userId = nextUserId;
    cloudStatus("Conectado", true);
    const profileName = String(cloudUser.user_metadata?.full_name || "").trim();
    const profileInput = document.getElementById("profileFullName");
    if (profileInput && document.activeElement !== profileInput) profileInput.value = profileName;
    const savedName = document.getElementById("profileNameSaved");
    const nameEditor = document.getElementById("profileNameEditor");
    const nameLabel = document.getElementById("profileNameLabel");
    if (savedName && nameEditor) { savedName.classList.toggle("hidden", !profileName); nameEditor.classList.toggle("hidden", !!profileName); if(nameLabel) nameLabel.textContent = profileName ? "Nombre guardado: " + profileName : ""; }
    const avatar = document.getElementById("profileAvatar");
    if (avatar) avatar.textContent = profileName ? profileName.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase() : "MS";
    document.getElementById("cloudUser").textContent = (profileName ? profileName + " · " : "") + cloudUser.email;
    await ensureCloudProfile(nextUser);
    if (refreshGeneration !== cloudSessionRefreshGeneration || cloudUser?.id !== userId) return;
    const hello = document.querySelector("header .hello");
    if (hello) hello.textContent = "¡Hola" + (profileName ? ", " + profileName.split(/\s+/)[0] : "") + "! Vamos paso a paso.";
    cloudMessage("Cuenta conectada. Pendientes, evidencias, horarios, temarios, exámenes, transcripciones, grabaciones y biblioteca se sincronizan cuando hay conexión.");
    if(typeof loadCloudRecordings==="function") await loadCloudRecordings(userId);
    if (refreshGeneration !== cloudSessionRefreshGeneration || cloudUser?.id !== userId) return;
    if(typeof renderSavedVoiceTranscripts==="function") renderSavedVoiceTranscripts();
    setupTaskRealtime();
    scheduleCloudSync(250);
    setTimeout(()=>{if(cloudUser?.id===userId)window.msbMaybeShowWelcome?.();},350);
  } else {
    cloudStatus("Sin conectar");
    cloudMessage("Inicia sesión para sincronizar tus datos académicos entre dispositivos.");
  }
}

// SINCRONIZACIÓN SEGURA POR CUENTA.
// Cada operación captura el UUID del usuario y nunca utiliza el usuario global
// después de un await para decidir a qué cuenta escribir.
let cloudSyncBusy = false;
let cloudSyncQueued = false;
let cloudSyncTimer = null;
let taskRealtimeChannel = null;
let applyingCloudChanges = false;
let cloudSyncOwnerId = null;

function msbNormalizeTaskType(value){
  const type=String(value||"").trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(/examen|exam|quiz|parcial/.test(type))return "Examen";
  if(/trabajo|project|proyecto|exposici|ensayo|informe/.test(type))return "Trabajo";
  if(/lectura|reading/.test(type))return "Lectura";
  if(/personal/.test(type))return "Personal";
  return "Tarea";
}
const getTaskUid = (task) => {
  if (!task.client_uid) task.client_uid = (crypto.randomUUID ? crypto.randomUUID() : "msb-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  return task.client_uid;
};
const accountScopedKeys = new Set(["msb_tasks","msb_classes","msb_topics","msb_task_deletions","msb_class_deletions","msb_voice_transcripts","msb_quizzes","msb_file_library","msb_quiz_deletions","msb_file_deletions"]);
const msbLocalStorageFailedKeys = new Set();
let msbLocalStorageWriteFailed = false;
const localStorageKeyForUser = (key, userId) => accountScopedKeys.has(key) && userId
  ? key + "::" + userId
  : key;
const readForUser = (key, fallback, userId) => {
  if (accountScopedKeys.has(key) && !userId) return fallback;
  try { return JSON.parse(localStorage.getItem(localStorageKeyForUser(key, userId))) ?? fallback; }
  catch { return fallback; }
};
const writeForUser = (key, value, userId) => {
  if (accountScopedKeys.has(key) && !userId) return false;
  const storageKey = localStorageKeyForUser(key, userId);
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
    msbLocalStorageFailedKeys.delete(storageKey);
    msbLocalStorageWriteFailed = msbLocalStorageFailedKeys.size > 0;
    return true;
  } catch (e) {
    msbLocalStorageFailedKeys.add(storageKey);
    msbLocalStorageWriteFailed = true;
    console.warn("No se pudo guardar el almacenamiento local de MSB:", e);
    cloudStatus("Error de guardado local");
    cloudMessage("No se pudo guardar un cambio en este dispositivo. Libera espacio o exporta un respaldo y vuelve a intentarlo.");
    return false;
  }
};
const readDeletionQueue = (userId = cloudUser?.id) => readForUser("msb_task_deletions", [], userId);
const writeDeletionQueue = (items, userId = cloudUser?.id) => writeForUser("msb_task_deletions", items, userId);
const matchesDeletion = (record, item) => Boolean(
  (item.client_uid && record.client_uid && item.client_uid === record.client_uid) ||
  (item.cloudId && record.cloudId && String(item.cloudId) === String(record.cloudId))
);
const isTaskTombstoned = (record, userId) => readDeletionQueue(userId).some(item => matchesDeletion(record, item));
const isClassTombstoned = (record, userId) => readForUser("msb_class_deletions", [], userId).some(item => matchesDeletion(record, item));

function persistSyncState(key,value,userId){
  if(!writeForUser(key,value,userId))throw new Error("No se pudo guardar localmente el estado de sincronización ("+key+").");
}
async function msbAssertRemoteDeletion(query) {
  const {data,error}=await query;
  if(error)throw error;
  if(!Array.isArray(data))throw new Error("No se pudo verificar que el registro haya desaparecido de la nube.");
  if(data.length)throw new Error("El registro todavía existe en la nube; la eliminación seguirá pendiente.");
  return true;
}

async function cloudProcessDeletions(userId) {
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if(!isCurrent())return;
  const queue = readDeletionQueue(userId);
  const remaining = [];
  for (const item of queue) {
    if (!isCurrent()) return;
    try {
      let taskId=item.cloudId||null;
      if(!taskId && item.client_uid){
        const {data:taskRow,error:taskLookupError}=await cloudClient.from("tasks").select("id").eq("user_id",userId).eq("client_uid",item.client_uid).maybeSingle();
        if(!isCurrent())return;
        if(taskLookupError)throw taskLookupError;
        taskId=taskRow?.id||null;
      }
      if(taskId){
        const {data:attachments,error:attachmentError}=await cloudClient.from("attachments").select("storage_path").eq("user_id",userId).eq("task_id",taskId);
        if(!isCurrent())return;
        if(attachmentError)throw attachmentError;
        const paths=(attachments||[]).map(a=>a.storage_path).filter(Boolean);
        if(paths.length){
          const {error:storageError}=await cloudClient.storage.from("msb-files").remove(paths);
          if(!isCurrent())return;
          if(storageError)throw storageError;
        }
      }
      let q = cloudClient.from("tasks").delete().eq("user_id", userId);
      if (taskId) q = q.eq("id", taskId);
      else if (item.client_uid) q = q.eq("client_uid", item.client_uid);
      else throw new Error("La eliminación pendiente no tiene un identificador verificable.");
      const { error } = await q;
      if(!isCurrent())return;
      if (error) throw error;
      let verify=cloudClient.from("tasks").select("id").eq("user_id",userId);
      verify=taskId?verify.eq("id",taskId):verify.eq("client_uid",item.client_uid);
      await msbAssertRemoteDeletion(verify.limit(1));
      if(!isCurrent())return;
      const localNow = readForUser('msb_tasks', [], userId).filter(t => !matchesDeletion(t, item));
      persistSyncState('msb_tasks', localNow, userId);
    } catch (e) { if(!isCurrent())return; remaining.push(item); }
  }
  if(!isCurrent())return;
  if(!writeDeletionQueue(remaining, userId))throw new Error("No se pudo guardar la cola local de eliminaciones de tareas.");
  if(remaining.length)throw new Error('Quedaron '+remaining.length+' eliminación(es) de tareas pendientes de confirmar en la nube.');
}

function msbNewUid(){
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16)});
}
async function ensureCloudSubject(userId, rawName){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  const name=String(rawName||'').trim();
  if(!name) return null;
  if(!isCurrent()) throw new Error('La sesión cambió durante la sincronización.');
  const {data:found,error:findError}=await cloudClient.from('subjects')
    .select('id,name').eq('user_id',userId);
  if(!isCurrent()) throw new Error('La sesión cambió durante la sincronización.');
  if(findError) throw findError;
  const normalized=name.trim().toLocaleLowerCase('es');
  const match=(found||[]).find(x=>String(x.name||'').trim().toLocaleLowerCase('es')===normalized);
  if(match) return match.id;
  const {data:created,error:createError}=await cloudClient.from('subjects')
    .insert({user_id:userId,name}).select('id').single();
  if(!isCurrent()) throw new Error('La sesión cambió durante la sincronización.');
  if(!createError) return created.id;
  // Si otro dispositivo creó la misma materia simultáneamente, recuperarla.
  if(createError.code==='23505'){
    const {data:again,error:againError}=await cloudClient.from('subjects')
      .select('id,name').eq('user_id',userId);
    if(!isCurrent()) throw new Error('La sesión cambió durante la sincronización.');
    if(againError) throw againError;
    const recovered=(again||[]).find(x=>String(x.name||'').trim().toLocaleLowerCase('es')===normalized);
    if(recovered) return recovered.id;
  }
  throw createError;
}
const msbWeekdayToNumber = day => ({Domingo:0,Lunes:1,Martes:2,'Miércoles':3,Jueves:4,Viernes:5,Sábado:6})[day];
const msbNumberToWeekday = n => n == null ? '' : (['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][Number(n)] || '');
function msbMergeAcademicRecords(remoteRecords, localRecords, syncSnapshot) {
  const baselineByUid = new Map((syncSnapshot || []).map(item => [String(item.client_uid || ""), item]).filter(([uid]) => uid));
  const localByUid = new Map((localRecords || []).map(item => [String(item.client_uid || ""), item]).filter(([uid]) => uid));
  const mergedRemote = (remoteRecords || []).map(remote => {
    const uid = String(remote.client_uid || "");
    if (!uid || !localByUid.has(uid)) return remote;
    const local = localByUid.get(uid);
    const baseline = baselineByUid.get(uid);
    const changedDuringSync = !baseline || JSON.stringify(local) !== JSON.stringify(baseline);
    return changedDuringSync
      ? { ...remote, ...local, id: local.id ?? remote.id, cloudId: remote.cloudId ?? local.cloudId }
      : remote;
  });
  const remoteUids = new Set(mergedRemote.map(item => String(item.client_uid || "")).filter(Boolean));
  const localOnly = (localRecords || []).filter(item => !item.client_uid || !remoteUids.has(String(item.client_uid)));
  return [...mergedRemote, ...localOnly];
}
async function cloudSyncAcademicData(userId){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if(!isCurrent()) return;
  // Capturar tombstones antes de cualquier await: una copia antigua nunca debe resucitar una sesión.
  const deletionQueueAtStart=readForUser('msb_class_deletions',[],userId);
  const wasDeleted=(record,item)=>Boolean((item.client_uid&&record.client_uid===item.client_uid)||(item.cloudId&&record.cloudId&&String(record.cloudId)===String(item.cloudId)));
  const classSnapshot=readForUser('msb_classes',[],userId).filter(c=>!deletionQueueAtStart.some(item=>wasDeleted(c,item))).map(c=>({...c,client_uid:c.client_uid||msbNewUid()}));
  const topicSnapshot=readForUser('msb_topics',[],userId).map(t=>({...t,client_uid:t.client_uid||msbNewUid()}));
  // Baselines stay immutable; upload steps may add cloudId to working records.
  const classSyncSnapshot=classSnapshot.map(c=>({...c}));
  const topicSyncSnapshot=topicSnapshot.map(t=>({...t}));
  persistSyncState('msb_classes',classSnapshot,userId);
  persistSyncState('msb_topics',topicSnapshot,userId);

  // Procesar eliminaciones de sesiones guardadas anteriormente en la nube.
  const deletionQueue=deletionQueueAtStart, remaining=[];
  for(const item of deletionQueue){
    if(!isCurrent())return;
    try{
      let q=cloudClient.from('class_schedule').delete().eq('user_id',userId);
      if(item.cloudId) q=q.eq('id',item.cloudId);
      else if(item.client_uid) q=q.eq('client_uid',item.client_uid);
      else throw new Error("La eliminación pendiente de horario no tiene un identificador verificable; se conservará para revisión.");
      const {error}=await q;if(!isCurrent())return;if(error)throw error;
      // Confirmar que Supabase ya no conserva la sesión antes de retirar el tombstone.
      let verify=cloudClient.from('class_schedule').select('id').eq('user_id',userId);
      if(item.cloudId)verify=verify.eq('id',item.cloudId);else if(item.client_uid)verify=verify.eq('client_uid',item.client_uid);
      const {data:stillThere,error:verifyError}=await verify.limit(1);if(!isCurrent())return;if(verifyError)throw verifyError;
      if((stillThere||[]).length)throw new Error('La sesión sigue presente en la nube; se reintentará la eliminación.');
      const localNow=readForUser('msb_classes',[],userId).filter(c=>!wasDeleted(c,item));
      persistSyncState('msb_classes',localNow,userId);
    }catch(e){if(!isCurrent())return;remaining.push(item)}
  }
  persistSyncState('msb_class_deletions',remaining,userId);
  if(remaining.length)throw new Error('Quedaron '+remaining.length+' eliminación(es) de horarios pendientes de confirmar en la nube.');

  for(const c of classSnapshot){
    if(!isCurrent())return;
    if(isClassTombstoned(c,userId)) continue;
    const weekday=msbWeekdayToNumber(c.day);
    if(!c.name?.trim()) continue;
    const subjectId=await ensureCloudSubject(userId,c.name);
    if(!isCurrent())return;
    if(isClassTombstoned(c,userId))continue;
    const row={user_id:userId,client_uid:c.client_uid,subject_id:subjectId,
      weekday:weekday===undefined?null:weekday,
      start_time:c.start||null,end_time:c.end||null,location:null,
      session_type:['Presencial','Virtual','Laboratorio'].includes(classKind(c))?classKind(c):'Por confirmar'};
    const {data,error}=await cloudClient.from('class_schedule')
      .upsert(row,{onConflict:'user_id,client_uid'}).select('id').single();
    if(!isCurrent())return;
    if(error)throw error;
    c.cloudId=data.id;
  }
  for(const t of topicSnapshot){
    if(!isCurrent())return;
    if(!t.topic?.trim()) continue;
    const subjectId=await ensureCloudSubject(userId,t.subject);
    if(!isCurrent())return;
    const notes=[t.outline||'',t.sourceText||''].filter(Boolean).join('\n\n')||null;
    const row={user_id:userId,client_uid:t.client_uid,subject_id:subjectId,title:t.topic.trim(),notes,progress:Number.isFinite(Number(t.progress))?Math.max(0,Math.min(100,Number(t.progress))):0};
    const {data,error}=await cloudClient.from('study_topics')
      .upsert(row,{onConflict:'user_id,client_uid'}).select('id').single();
    if(!isCurrent())return;
    if(error)throw error;
    t.cloudId=data.id;
  }

  if(!isCurrent())return;
  // Evitar embeds de subjects: class_schedule y study_topics también pueden
  // tener más de una FK hacia subjects. Descargar por separado y resolver por ID.
  const {data:remoteClasses,error:classError}=await cloudClient.from('class_schedule')
    .select('id,client_uid,subject_id,weekday,start_time,end_time,session_type')
    .eq('user_id',userId).order('weekday').order('start_time');
  if(!isCurrent())return;
  if(classError)throw classError;
  if(!isCurrent())return;
  const {data:remoteTopics,error:topicError}=await cloudClient.from('study_topics')
    .select('id,client_uid,subject_id,title,notes,progress')
    .eq('user_id',userId).order('created_at',{ascending:false});
  if(!isCurrent())return;
  if(topicError)throw topicError;
  if(!isCurrent())return;
  const {data:academicSubjects,error:academicSubjectsError}=await cloudClient.from('subjects')
    .select('id,name').eq('user_id',userId);
  if(!isCurrent())return;
  if(academicSubjectsError)throw academicSubjectsError;
  if(!isCurrent())return;
  const academicSubjectNames=new Map((academicSubjects||[]).map(s=>[String(s.id),s.name||'']));

  const remoteClassList=(remoteClasses||[]).map(r=>({id:'cloud-'+r.id,cloudId:r.id,client_uid:r.client_uid,
    name:academicSubjectNames.get(String(r.subject_id))||'Materia',day:r.weekday==null?'':msbNumberToWeekday(r.weekday),start:r.start_time||'',end:r.end_time||'',type:r.session_type||'Por confirmar'})).filter(c=>!isClassTombstoned(c,userId));
  const remoteTopicList=(remoteTopics||[]).map(r=>({id:'cloud-'+r.id,cloudId:r.id,client_uid:r.client_uid,
    subject:academicSubjectNames.get(String(r.subject_id))||'',topic:r.title,outline:r.notes||'',files:0,progress:r.progress||0}));
  const localClasses=readForUser('msb_classes',[],userId).filter(c=>!isClassTombstoned(c,userId));
  const localTopics=readForUser('msb_topics',[],userId);
  // Same-UID local edits made during the network round trip must win locally.
  classes=msbMergeAcademicRecords(remoteClassList,localClasses,classSyncSnapshot);
  topics=msbMergeAcademicRecords(remoteTopicList,localTopics,topicSyncSnapshot);
  persistSyncState('msb_classes',classes,userId);
  persistSyncState('msb_topics',topics,userId);
  renderClasses();renderTopics();
}

async function cloudUploadTaskEvidence(userId, task){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if(!task?.evidence || !task.cloudId || task.cloudAttachmentPath || !isCurrent())return;
  const response=await fetch(task.evidence);
  if(!response.ok)throw new Error('No se pudo leer la evidencia local de la tarea.');
  if(!isCurrent())return;
  const blob=await response.blob();
  if(!isCurrent())return;
  const mime=blob.type||'image/jpeg';
  const ext=mime.includes('png')?'png':mime.includes('webp')?'webp':'jpg';
  const path=userId+'/attachments/'+getTaskUid(task)+'.'+ext;
  const {error:uploadError}=await cloudClient.storage.from('msb-files').upload(path,blob,{contentType:mime,upsert:true});
  if(!isCurrent())return;
  if(uploadError)throw uploadError;
  const row={user_id:userId,task_id:task.cloudId,file_name:task.evidenceName||('evidencia.'+ext),storage_path:path,mime_type:mime};
  const {error}=await cloudClient.from('attachments').upsert(row,{onConflict:'user_id,task_id,storage_path'});
  if(!isCurrent())return;
  if(error)throw error;
  task.cloudAttachmentPath=path;
}
async function cloudRestoreTaskEvidence(userId, remoteTasks){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if(!isCurrent())return;
  const {data:rows,error}=await cloudClient.from('attachments').select('task_id,file_name,storage_path,mime_type').eq('user_id',userId).not('task_id','is',null);
  if(!isCurrent())return;
  if(error)throw error;
  for(const row of (rows||[])){
    if(!isCurrent())return;
    const task=remoteTasks.find(t=>String(t.cloudId)===String(row.task_id));
    if(!task || task.evidence)continue;
    if(!row.storage_path)throw new Error('La evidencia '+(row.file_name||row.task_id)+' no tiene una ruta privada recuperable.');
    const {data:signed,error:signedError}=await cloudClient.storage.from('msb-files').createSignedUrl(row.storage_path,900);
    if(!isCurrent())return;
    if(signedError||!signed?.signedUrl)throw new Error('No se pudo obtener acceso a la evidencia '+(row.file_name||row.task_id)+': '+(signedError?.message||'URL privada no disponible'));
    const response=await fetch(signed.signedUrl);
    if(!isCurrent())return;
    if(!response.ok)throw new Error('No se pudo descargar la evidencia '+(row.file_name||row.task_id)+' (HTTP '+response.status+').');
    const blob=await response.blob();
    if(!isCurrent())return;
    task.evidence=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});
    if(!isCurrent())return;
    task.evidenceName=row.file_name||'Evidencia';task.cloudAttachmentPath=row.storage_path;
  }
}

async function cloudUploadTasks(userId, taskSnapshot) {
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if (!userId || !isCurrent()) return;
  for (const t of taskSnapshot) {
    if (!isCurrent()) return;
    // Una eliminación pendiente siempre gana frente a una copia antigua del snapshot.
    if (isTaskTombstoned(t, userId)) continue;
    const uid = getTaskUid(t);
    const subjectId = await ensureCloudSubject(userId, t.subject);
    if (!isCurrent()) return;
    if (isTaskTombstoned(t,userId)) continue;
    const row = {
      user_id: userId,
      client_uid: uid,
      subject_id: subjectId,
      title: t.name,
      description: [t.subject ? "Materia: " + t.subject : "", t.due_time ? "Hora límite: " + t.due_time : "", t.description ? "Detalle: " + t.description : "", t.evidenceName ? "Archivo adjunto local: " + t.evidenceName : ""].filter(Boolean).join("\n") || null,
      task_type: String(t.type || "tarea").toLowerCase(),
      due_at: t.date ? new Date(t.date + "T12:00:00.000Z").toISOString() : null,
      status: t.done ? "completada" : "pendiente",
      source: "Mi Segundo Cerebro"
    };
    if (!t.cloudId) {
      let legacy = cloudClient.from("tasks").select("id,client_uid")
        .eq("user_id", userId).eq("title", row.title);
      legacy = row.due_at ? legacy.eq("due_at", row.due_at) : legacy.is("due_at", null);
      const { data: matches, error: legacyError } = await legacy.limit(1);
      if (!isCurrent()) return;
      if (isTaskTombstoned(t,userId)) continue;
      if (legacyError) throw legacyError;
      if (matches?.length) {
        t.cloudId = matches[0].id;
        if (matches[0].client_uid) t.client_uid = matches[0].client_uid;
        row.client_uid = t.client_uid;
      }
    }
    if (!isCurrent()) return;
    if (t.cloudId) {
      const { error } = await cloudClient.from("tasks").update(row)
        .eq("user_id", userId).eq("id", t.cloudId);
      if (!isCurrent()) return;
      if (error) throw error;
      if (isTaskTombstoned(t,userId)) continue;
    } else {
      const { data, error } = await cloudClient.from("tasks")
        .upsert(row, { onConflict: "user_id,client_uid" })
        .select("id").single();
      if (!isCurrent()) return;
      if (error) throw error;
      if (isTaskTombstoned(t,userId)) continue;
      t.cloudId = data.id;
    }
    await cloudUploadTaskEvidence(userId,t);
    if (!isCurrent()) return;
  }
  // No reemplazar el estado local con el snapshot antiguo: el usuario pudo
  // editar o crear tareas mientras las escrituras remotas estaban pendientes.
  if (isCurrent()) {
    const latestLocal = readForUser("msb_tasks", [], userId);
    const latestByUid = new Map(latestLocal.map(item => [getTaskUid(item), item]));
    const uploadedByUid = new Map(taskSnapshot.map(item => [getTaskUid(item), item]));
    const merged = latestLocal.map(item => {
      const uploaded = uploadedByUid.get(getTaskUid(item));
      if (!uploaded) return item;
      // Los campos locales más recientes ganan; solo recuperamos IDs remotos
      // creados durante esta sincronización si todavía no existen localmente.
      return { ...uploaded, ...item, cloudId: item.cloudId || uploaded.cloudId };
    }).filter(item => !isTaskTombstoned(item, userId));
    const latestUids = new Set(merged.map(getTaskUid));
    for (const uploaded of taskSnapshot) {
      const uid = getTaskUid(uploaded);
      if (!latestUids.has(uid) && !isTaskTombstoned(uploaded, userId)) {
        merged.push(uploaded);
        latestUids.add(uid);
      }
    }
    tasks = merged;
    if(!writeForUser("msb_tasks", merged, userId))throw new Error("No se pudo guardar localmente la sincronización de tareas.");
  }
}

async function cloudDownloadTasks(userId = cloudUser?.id, syncSnapshot = null) {
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if (!userId || !isCurrent()) return;
  // No hacer embed de subjects: existen varias FK entre tasks y subjects,
  // por lo que PostgREST no puede elegir una relación automáticamente.
  const { data, error } = await cloudClient.from("tasks")
    .select("id,client_uid,subject_id,title,description,task_type,due_at,status")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (!isCurrent()) return;
  if (error) throw error;
  // Resolver materias con una consulta independiente, siempre limitada al usuario.
  const { data: subjectRows, error: subjectError } = await cloudClient.from("subjects")
    .select("id,name").eq("user_id", userId);
  if (!isCurrent()) return;
  if (!isCurrent()) return;
  if (subjectError) throw subjectError;
  const subjectNames = new Map((subjectRows || []).map(s => [String(s.id), s.name || ""]));
  const remote = (data || []).map(r => {
    const descriptionLines=String(r.description||"").split(/\r?\n/);
    const readMeta=label=>{const line=descriptionLines.find(value=>value.startsWith(label+": "));return line?line.slice(label.length+2).trim():"";};
    const dueTime=readMeta("Hora límite"),detailStart=descriptionLines.findIndex(value=>value.startsWith("Detalle: "));
    const detail=detailStart<0?"":descriptionLines.slice(detailStart).filter((value,index)=>index===0||!value.startsWith("Archivo adjunto local: ")).join("\n").replace(/^Detalle: /,"");
    return {
      id: "cloud-" + r.id, cloudId: r.id, client_uid: r.client_uid,
      name: r.title, subject: subjectNames.get(String(r.subject_id)) || readMeta("Materia"),
      date: r.due_at ? r.due_at.slice(0,10) : "",
      due_time: /^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)?dueTime:"",
      description: detail,
      type: msbNormalizeTaskType(r.task_type), done: r.status === "completada",
      evidenceName: "", evidence: null
    };
  }).filter(t => !isTaskTombstoned(t, userId));
  // Si una tarea cambió mientras esta sincronización estaba en curso, conservar
  // su versión local y dejar que la siguiente vuelta suba ese cambio a la nube.
  const snapshotByUid = new Map((syncSnapshot || []).map(item => [getTaskUid(item), item]));
  const currentByUid = new Map(readForUser("msb_tasks", [], userId).map(item => [getTaskUid(item), item]));
  const mergedRemote = remote.map(remoteTask => {
    const uid = getTaskUid(remoteTask);
    const localTask = currentByUid.get(uid);
    if (!localTask) return remoteTask;
    const snapshotTask = snapshotByUid.get(uid);
    const changedDuringSync = !snapshotTask || JSON.stringify(localTask) !== JSON.stringify(snapshotTask);
    return changedDuringSync ? { ...remoteTask, ...localTask, cloudId: remoteTask.cloudId } : remoteTask;
  });
  remote.splice(0, remote.length, ...mergedRemote);
  await cloudRestoreTaskEvidence(userId,remote);
  if (!isCurrent()) return;
  if(!isCurrent())return;
  const currentLocal = readForUser("msb_tasks", [], userId);
  const remoteUids = new Set(remote.map(t => t.client_uid).filter(Boolean));
  const remoteIds = new Set(remote.map(t => String(t.cloudId)));
  const localOnly = currentLocal.filter(t =>
    !isTaskTombstoned(t, userId) && !remoteUids.has(t.client_uid) && !(t.cloudId && remoteIds.has(String(t.cloudId)))
  );
  if (!isCurrent()) return;
  applyingCloudChanges = true;
  tasks = [...remote, ...localOnly];
  tasks.forEach(getTaskUid);
  if(!writeForUser("msb_tasks", tasks, userId)){applyingCloudChanges=false;throw new Error("No se pudo guardar localmente la lista de tareas sincronizada.");}
  renderTasks();
  applyingCloudChanges = false;
}

function persistExtendedSyncState(key,value,userId){
  persistSyncState(key,value,userId);
}
async function cloudSyncExtendedData(userId){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if(!isCurrent()) return;

  // Quiz deletion queue is applied before uploads, so deleted records are not resurrected.
  const quizDeletes=readForUser('msb_quiz_deletions',[],userId),pendingQuizDeletes=[];
  for(const item of quizDeletes){
    try{
      if(!item?.client_uid)throw new Error("La eliminación pendiente de examen no tiene un identificador verificable.");
      const {error}=await cloudClient.from('msb_quizzes').delete().eq('user_id',userId).eq('client_uid',item.client_uid);
      if(!isCurrent())return;
      if(error)throw error;
      const verify=cloudClient.from('msb_quizzes').select('client_uid').eq('user_id',userId).eq('client_uid',item.client_uid).limit(1);
      await msbAssertRemoteDeletion(verify);
      if(!isCurrent())return;
    }catch(e){if(!isCurrent())return;pendingQuizDeletes.push(item)}
  }
  persistExtendedSyncState('msb_quiz_deletions',pendingQuizDeletes,userId);
  if(pendingQuizDeletes.length)throw new Error('Quedaron '+pendingQuizDeletes.length+' eliminación(es) de exámenes pendientes de confirmar en la nube.');

  const fileDeletes=readForUser('msb_file_deletions',[],userId),pendingFileDeletes=[];
  for(const item of fileDeletes){
    try{
      let storagePath=item.storage_path||null;
      if(!storagePath){
        const {data:remoteFile,error:lookupError}=await cloudClient.from('msb_files').select('storage_path').eq('user_id',userId).eq('client_uid',item.client_uid).maybeSingle();
        if(!isCurrent())return;
        if(lookupError)throw lookupError;
        storagePath=remoteFile?.storage_path||null;
      }
      if(storagePath){const {error:removeError}=await cloudClient.storage.from('msb-files').remove([storagePath]);if(!isCurrent())return;if(removeError)throw removeError;}
      if(!item?.client_uid)throw new Error("La eliminación pendiente de archivo no tiene un identificador verificable.");
      const {error}=await cloudClient.from('msb_files').delete().eq('user_id',userId).eq('client_uid',item.client_uid);
      if(!isCurrent())return;
      if(error)throw error;
      const verify=cloudClient.from('msb_files').select('client_uid').eq('user_id',userId).eq('client_uid',item.client_uid).limit(1);
      await msbAssertRemoteDeletion(verify);
      if(!isCurrent())return;
      const localOriginalId=item.local_id||item.client_uid;
      if(localOriginalId){await deleteMSBOriginal(localOriginalId);if(!isCurrent())return;}
    }catch(e){if(!isCurrent())return;pendingFileDeletes.push(item)}
  }
  persistExtendedSyncState('msb_file_deletions',pendingFileDeletes,userId);
  if(pendingFileDeletes.length)throw new Error('Quedaron '+pendingFileDeletes.length+' eliminación(es) de archivos pendientes de confirmar en la nube.');

  let localQuizzes=readForUser('msb_quizzes',[],userId);
  for(const q of localQuizzes){
    q.client_uid=q.client_uid||q.id||msbNewUid();
    if(!q.id)q.id=q.client_uid;
  }
  persistExtendedSyncState('msb_quizzes',localQuizzes,userId);
  const quizSyncSnapshot=JSON.parse(JSON.stringify(localQuizzes));
  for(const q of localQuizzes){
    if(!isCurrent())return;
    const payload={questions:Array.isArray(q.questions)?q.questions:[],lastScore:q.lastScore??null,lastAttemptAt:q.lastAttemptAt||null};
    const {error}=await cloudClient.from('msb_quizzes').upsert({user_id:userId,client_uid:q.client_uid,title:q.title||'Examen',subject:q.subject||null,payload,created_at:q.createdAt||new Date().toISOString(),updated_at:q.updatedAt||q.lastAttemptAt||q.createdAt||new Date().toISOString()},{onConflict:'user_id,client_uid'});
    if(!isCurrent())return;
    if(error)throw error;
  }
  const {data:remoteQuizzes,error:quizError}=await cloudClient.from('msb_quizzes').select('client_uid,title,subject,payload,created_at,updated_at').eq('user_id',userId).order('created_at',{ascending:false});
  if(!isCurrent())return;
  if(quizError)throw quizError;
  if(!isCurrent())return;
  const latestQuizDeletes=readForUser('msb_quiz_deletions',[],userId);
  const latestDeletedQuizIds=new Set(latestQuizDeletes.map(d=>d.client_uid));
  const quizRemote=(remoteQuizzes||[]).filter(r=>!latestDeletedQuizIds.has(r.client_uid)).map(r=>({id:r.client_uid,client_uid:r.client_uid,title:r.title,subject:r.subject||'',questions:Array.isArray(r.payload?.questions)?r.payload.questions:[],lastScore:r.payload?.lastScore??null,lastAttemptAt:r.payload?.lastAttemptAt||null,createdAt:r.created_at,updatedAt:r.updated_at}));
  const currentLocalQuizzes=readForUser('msb_quizzes',[],userId);
  const liveQuizzes=currentLocalQuizzes.filter(q=>!latestDeletedQuizIds.has(q.client_uid||q.id));
  quizzes=msbMergeAcademicRecords(quizRemote,liveQuizzes,quizSyncSnapshot)
    .filter(q=>!latestDeletedQuizIds.has(q.client_uid||q.id));
  persistExtendedSyncState('msb_quizzes',quizzes,userId);
  renderQuizList();

  // Voice transcripts: stable client UID allows idempotent upsert across devices.
  let localTranscripts=readForUser('msb_voice_transcripts',[],userId);
  for(const item of localTranscripts)item.client_uid=item.client_uid||msbNewUid();
  persistExtendedSyncState('msb_voice_transcripts',localTranscripts,userId);
  const transcriptSyncSnapshot=JSON.parse(JSON.stringify(localTranscripts));
  for(const item of localTranscripts){
    if(!isCurrent())return;
    const {error}=await cloudClient.from('msb_voice_transcripts').upsert({user_id:userId,client_uid:item.client_uid,content:item.text||item.content||'',created_at:item.created_at||item.createdAt||new Date().toISOString()},{onConflict:'user_id,client_uid'});
    if(!isCurrent())return;
    if(error)throw error;
  }
  const {data:remoteTranscripts,error:transcriptError}=await cloudClient.from('msb_voice_transcripts').select('client_uid,content,created_at').eq('user_id',userId).order('created_at',{ascending:false});
  if(!isCurrent())return;
  if(transcriptError)throw transcriptError;
  if(!isCurrent())return;
  const transcriptRemote=(remoteTranscripts||[]).map(r=>({client_uid:r.client_uid,text:r.content,created_at:r.created_at}));
  const currentLocalTranscripts=readForUser('msb_voice_transcripts',[],userId);
  const mergedTranscripts=msbMergeAcademicRecords(transcriptRemote,currentLocalTranscripts,transcriptSyncSnapshot).slice(0,50);
  persistExtendedSyncState('msb_voice_transcripts',mergedTranscripts,userId);
  if(typeof renderSavedVoiceTranscripts==="function")renderSavedVoiceTranscripts();

  // Original documents: upload from IndexedDB on first sync, or download into IndexedDB
  // when another signed-in device has only the cloud metadata.
  const localDocs=readForUser('msb_file_library',[],userId);
  for(const doc of localDocs)doc.client_uid=doc.client_uid||doc.id||msbNewUid();
  persistExtendedSyncState('msb_file_library',localDocs,userId);
  const librarySyncSnapshot=JSON.parse(JSON.stringify(localDocs));
  for(const doc of localDocs){
    if(!isCurrent())return;
    const local=await getMSBOriginal(doc.id).catch(()=>null);
    if(!isCurrent())return;
    if(!doc.storage_path && (!local?.blob || local.owner!==userId)){
      throw new Error("El original "+(doc.name||doc.client_uid)+" no está disponible en este dispositivo ni tiene una copia registrada en la nube. Conserva el dispositivo o respaldo original.");
    }
    if(!doc.storage_path && local?.blob && local.owner===userId){
      const cleanName=String(doc.name||'archivo').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(0,100)||'archivo';
      const path=userId+'/'+doc.client_uid+'/'+cleanName;
      const mime=doc.type||local.type||'application/octet-stream';
      const {error:uploadError}=await cloudClient.storage.from('msb-files').upload(path,local.blob,{contentType:mime,upsert:true});
      if(!isCurrent())return;
      if(uploadError)throw uploadError;
      doc.storage_path=path;
      doc.owner=userId;
    }
    if(doc.storage_path){
      const row={user_id:userId,client_uid:doc.client_uid,file_name:doc.name||'Archivo',storage_path:doc.storage_path,mime_type:doc.type||null,size_bytes:Number(doc.size||0),destination:['library','tasks','study','agenda'].includes(doc.destination)?doc.destination:'library',title:doc.title||doc.name||null,subject:doc.subject||null};
      const {error}=await cloudClient.from('msb_files').upsert(row,{onConflict:'user_id,client_uid'});
      if(!isCurrent())return;
      if(error)throw error;
    }
  }

  const {data:remoteDocs,error:docsError}=await cloudClient.from('msb_files').select('client_uid,file_name,storage_path,mime_type,size_bytes,destination,title,subject,created_at').eq('user_id',userId).order('created_at',{ascending:false});
  if(!isCurrent())return;
  if(docsError)throw docsError;
  if(!isCurrent())return;
  const currentFileDeletes=readForUser('msb_file_deletions',[],userId);
  const deletedFileIds=new Set(currentFileDeletes.map(d=>d.client_uid));
  const currentLocalDocs=readForUser('msb_file_library',[],userId);
  const mergedDocs=currentLocalDocs.filter(d=>!deletedFileIds.has(d.client_uid||d.id));
  for(const row of (remoteDocs||[])){
    if(deletedFileIds.has(row.client_uid))continue;
    let doc=mergedDocs.find(d=>(d.client_uid||d.id)===row.client_uid);
    if(!doc){
      doc={id:row.client_uid,client_uid:row.client_uid,name:row.file_name,type:row.mime_type||'',size:Number(row.size_bytes||0),kind:(row.file_name||'Archivo').split('.').pop().toUpperCase(),destination:row.destination||'library',destinationLabel:({library:'Biblioteca',tasks:'Pendientes',study:'Estudio',agenda:'Agenda'})[row.destination]||'Biblioteca',createdAt:row.created_at,subject:row.subject||'',title:row.title||'',owner:userId,storage_path:row.storage_path};
      mergedDocs.push(doc);
    }else{doc.storage_path=row.storage_path;doc.owner=userId;}
    const cached=await getMSBOriginal(doc.id).catch(()=>null);
    if(!isCurrent())return;
    // Nunca sobrescribir un original local cuyo propietario no coincida.
    if(cached?.blob&&cached.owner!==userId)throw new Error("El original "+(row.file_name||row.client_uid)+" ya existe localmente con un propietario distinto o no verificable. No se sobrescribió para proteger los datos.");
    if(cached?.blob){
      if(!row.storage_path)throw new Error("El original "+(row.file_name||row.client_uid)+" está localmente, pero no tiene una ruta de nube registrada.");
      const {data:remoteCheck,error:remoteCheckError}=await cloudClient.storage.from('msb-files').createSignedUrl(row.storage_path,60);
      if(!isCurrent())return;
      if(remoteCheckError||!remoteCheck?.signedUrl){
        const {error:repairError}=await cloudClient.storage.from('msb-files').upload(row.storage_path,cached.blob,{contentType:row.mime_type||cached.type||'application/octet-stream',upsert:true});
        if(!isCurrent())return;
        if(repairError)throw new Error("No se pudo reparar la copia en nube de "+(row.file_name||row.client_uid)+": "+repairError.message);
        const {data:verified,error:verifyError}=await cloudClient.storage.from('msb-files').createSignedUrl(row.storage_path,60);
        if(!isCurrent())return;
        if(verifyError||!verified?.signedUrl)throw new Error("La copia en nube de "+(row.file_name||row.client_uid)+" sigue sin estar disponible después de reintentar.");
      }
    }
    if(!cached?.blob){
      if(!row.storage_path)throw new Error("El archivo "+(row.file_name||row.client_uid)+" no tiene una ruta de almacenamiento recuperable.");
      const {data:signed,error:signedError}=await cloudClient.storage.from('msb-files').createSignedUrl(row.storage_path,3600);
      if(!isCurrent())return;
      if(signedError||!signed?.signedUrl)throw new Error("No se pudo obtener acceso al original "+(row.file_name||row.client_uid)+": "+(signedError?.message||"URL privada no disponible"));
      const response=await fetch(signed.signedUrl);
      if(!isCurrent())return;
      if(!response.ok)throw new Error("No se pudo descargar el original "+(row.file_name||row.client_uid)+" (HTTP "+response.status+").");
      const blob=await response.blob();
      if(!isCurrent())return;
      if(Number(row.size_bytes)>0&&blob.size!==Number(row.size_bytes))throw new Error("El original "+(row.file_name||row.client_uid)+" llegó incompleto; se conservarán los datos locales y se reintentará.");
      const file=new File([blob],row.file_name,{type:row.mime_type||blob.type||'application/octet-stream'});
      await saveMSBOriginal(file,{id:row.client_uid,createdAt:row.created_at,owner:userId});
      if(!isCurrent())return;
    }
  }
  if(!isCurrent())return;
  const latestLocalDocs=readForUser('msb_file_library',[],userId);
  const latestFileDeletes=readForUser('msb_file_deletions',[],userId);
  const latestDeletedIds=new Set(latestFileDeletes.map(d=>d.client_uid));
  const finalDocs=msbMergeAcademicRecords(mergedDocs,latestLocalDocs,librarySyncSnapshot);
  const remoteByUid=new Map((remoteDocs||[]).map(row=>[String(row.client_uid),row]));
  for(const doc of finalDocs){
    const remote=remoteByUid.get(String(doc.client_uid||doc.id||''));
    if(remote){doc.storage_path=remote.storage_path;doc.owner=userId;}
  }
  persistExtendedSyncState('msb_file_library',finalDocs.filter(doc=>!latestDeletedIds.has(doc.client_uid||doc.id)),userId);
  renderMSBLibrary();
}

async function cloudSyncAll() {
  const userId = cloudUser?.id;
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  if (!userId || !cloudClient) return;
  if (cloudSyncBusy) {
    if (cloudSyncOwnerId === userId) cloudSyncQueued = true;
    else cloudSyncQueued = true;
    return;
  }
  cloudSyncBusy = true;
  cloudSyncOwnerId = userId;
  // Capturar eliminaciones antes de procesar la cola para filtrar cualquier snapshot antiguo.
  const taskTombstonesAtStart = readDeletionQueue(userId);
  const taskSnapshot = JSON.parse(JSON.stringify(readForUser("msb_tasks", [], userId)))
    .filter(t => !taskTombstonesAtStart.some(item => matchesDeletion(t, item)));
  let syncIndicatorTimer = null;
  try {
    syncIndicatorTimer = setTimeout(() => {
      if (isCurrent() && cloudSyncBusy) cloudStatus("Sincronizando…");
    }, 900);
    await cloudProcessDeletions(userId);
    if (!isCurrent()) return;
    // El snapshot se toma antes de procesar la cola; filtrar tombstones evita resucitar tareas borradas.
    const safeTaskSnapshot = taskSnapshot.filter(t => !isTaskTombstoned(t, userId));
    await cloudUploadTasks(userId, safeTaskSnapshot);
    if (!isCurrent()) return;
    await cloudDownloadTasks(userId, safeTaskSnapshot);
    if (!isCurrent()) return;
    await cloudSyncAcademicData(userId);
    if (!isCurrent()) return;
    await loadCloudRecordings(userId);
    if (!isCurrent()) return;
    await cloudSyncExtendedData(userId);
    if (!isCurrent()) return;
    const lateDeletionCount=readDeletionQueue(userId).length
      +readForUser('msb_class_deletions',[],userId).length
      +readForUser('msb_quiz_deletions',[],userId).length
      +readForUser('msb_file_deletions',[],userId).length;
    if(lateDeletionCount)throw new Error('Se añadieron '+lateDeletionCount+' eliminación(es) durante la sincronización. Se reintentará para confirmar que no reaparezcan.');
    if (msbLocalStorageWriteFailed) {
      cloudStatus("Error de guardado local");
      cloudMessage("Al menos un cambio no pudo guardarse en este dispositivo. No cierres ni recargues todavía; libera espacio y vuelve a introducir el cambio.");
    } else {
      cloudStatus("Conectado", true);
      cloudMessage("Sincronización activa para esta cuenta. Los datos de otras cuentas no se mezclan.");
    }
  } catch (e) {
    if (isCurrent()) {
      cloudStatus("Pendiente de sincronizar");
      cloudMessage("No se pudo completar la sincronización: " + (e.message || String(e)) + ". Comprueba las políticas RLS y la estructura de Supabase.");
      void msb7SendTelemetry("sync_error","error","cloud_sync");
    }
  } finally {
    clearTimeout(syncIndicatorTimer);
    cloudSyncBusy = false;
    cloudSyncOwnerId = null;
    if (cloudSyncQueued) {
      cloudSyncQueued = false;
      setTimeout(() => { if (cloudUser?.id) cloudSyncAll(); }, 300);
    }
  }
}

function scheduleCloudSync(delay = 900) {
  if (!cloudUser || applyingCloudChanges) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    if (!navigator.onLine) { cloudStatus("Sin conexión · cambios pendientes"); return; }
    cloudSyncAll();
  }, delay);
}
window.addEventListener("offline", () => {
  if (cloudUser) cloudStatus("Sin conexión · cambios pendientes");
});
window.addEventListener("online", () => { if (cloudUser) scheduleCloudSync(250); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && cloudUser) scheduleCloudSync(300);
});

function setupTaskRealtime() {
  if (!cloudUser || !cloudClient) return;
  if (taskRealtimeChannel) cloudClient.removeChannel(taskRealtimeChannel);
  const subscribedUserId = cloudUser.id;
  taskRealtimeChannel = cloudClient.channel("msb-data-" + subscribedUserId)
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "class_schedule", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "study_topics", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "msb_quizzes", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "msb_voice_transcripts", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "msb_files", filter: "user_id=eq." + subscribedUserId }, () => {
      if (cloudUser?.id === subscribedUserId && !cloudSyncBusy) scheduleCloudSync(500);
    })
    .subscribe();
}
const $=id=>document.getElementById(id);
const localStorageKey = (key) => localStorageKeyForUser(key, cloudUser?.id);
const read=(k,d)=>readForUser(k,d,cloudUser?.id);
const write=(k,v)=>writeForUser(k,v,cloudUser?.id);
// No cargar datos académicos globales antes de identificar la cuenta.
let tasks=[], classes=[], topics=[];
function showTab(id){
 if(id==='msbAdmin' && (!cloudUser?.id || msb7AdminAuthorizedUserId!==cloudUser.id)){
  document.getElementById('msbAdmin')?.classList.add('hidden');
  cloudMessage("El panel requiere una sesión administrativa autorizada.");
  return;
 }
 document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===id));
 // El panel solo se muestra después de que el Worker autorizó el acceso administrativo.
 if(id==='msbAdmin') document.getElementById('msbAdmin')?.classList.remove('hidden');
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));
 const dashboard=document.getElementById('headerDashboard');
 if(dashboard) dashboard.classList.toggle('hidden',id!=='home');
 document.querySelectorAll('#desktopTaskRail .rail-context').forEach(box=>box.classList.toggle('active',box.dataset.rail===id));
 window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
$("railViewAll")?.addEventListener('click',()=>showTab('tasks'));$("railAddTask")?.addEventListener('click',()=>{showTab('tasks');setTimeout(()=>$("taskName")?.focus(),150)});
function renderTasks(){
 if(typeof calendarRender==='function')calendarRender();
 if($('pendingCount'))$('pendingCount').textContent=tasks.filter(t=>!t.done).length;if($('doneCount'))$('doneCount').textContent=tasks.filter(t=>t.done).length;const rhp=$('railHomePending'),rhd=$('railHomeDone');if(rhp)rhp.textContent=tasks.filter(t=>!t.done).length;if(rhd)rhd.textContent=tasks.filter(t=>t.done).length;const recent=$('railHomeRecent');if(recent){recent.innerHTML='';const list=tasks.filter(t=>!t.done).slice(0,4);if(!list.length)recent.innerHTML='<span class="muted small">No tienes pendientes abiertos.</span>';else list.forEach(t=>{const row=document.createElement('div');row.className='rail-mini-item';row.textContent=t.name;recent.append(row)});} $('taskBadge').textContent=tasks.length+' tareas';$('taskList').innerHTML='';
 if(!tasks.length){$('taskList').innerHTML='<p class="muted">No tienes pendientes registrados. ¡Puedes agregar uno!</p>';const emptyRail=$("railTaskList");if(emptyRail)emptyRail.innerHTML='<p class="muted small">No tienes pendientes abiertos. ¡Buen trabajo!</p>';updateTaskSelectionUI();return}
 tasks.forEach(t=>{let d=document.createElement('div');d.className='task'+(t.done?' done':'');
 let pick=document.createElement('input');pick.type='checkbox';pick.className='task-select';pick.checked=selectedTaskIds.has(String(t.id));pick.setAttribute('aria-label','Seleccionar '+t.name);pick.onchange=()=>{if(pick.checked)selectedTaskIds.add(String(t.id));else selectedTaskIds.delete(String(t.id));updateTaskSelectionUI()};
 let c=document.createElement('input');c.type='checkbox';c.checked=!!t.done;c.setAttribute('aria-label',t.done?'Marcar como pendiente':'Marcar como completada');c.onchange=()=>{const previousDone=!!t.done,previousCompletedAt=t.completedAt??null,next=c.checked;t.done=next;t.completedAt=next?new Date().toISOString():null;if(!write('msb_tasks',tasks)){t.done=previousDone;t.completedAt=previousCompletedAt;c.checked=previousDone;return;}renderTasks();if(cloudUser){cloudMessage('Guardando estado de la tarea…');scheduleCloudSync(350)}else cloudMessage('Cambio guardado en este dispositivo. Inicia sesión para compartirlo.');};
 let box=document.createElement('div');box.style.flex='1';let name=document.createElement('div');name.className='taskname';name.textContent=t.name;let meta=document.createElement('div');meta.className='muted small';meta.textContent=[t.subject,t.type,t.date,t.due_time||t.dueTime].filter(Boolean).join(' · ');box.append(name,meta);if(t.description){let detail=document.createElement('div');detail.className='muted small';detail.textContent=t.description;box.append(detail);}
 if(t.evidenceName){let ev=document.createElement('div');ev.className='muted small';ev.textContent='📎 '+t.evidenceName;box.append(ev)}
 if(t.evidence){let view=document.createElement('button');view.className='secondary';view.textContent='Ver captura';view.style.marginTop='6px';view.onclick=()=>{if(!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(String(t.evidence)))return msbAlert('La evidencia guardada no es una imagen válida.');let w=window.open('','_blank');if(!w)return msbAlert('El navegador bloqueó la ventana de evidencia. Permite ventanas emergentes para MSB.');w.opener=null;const img=w.document.createElement('img');img.style.cssText='max-width:100%;height:auto';img.src=t.evidence;w.document.body.append(img);w.document.title='Evidencia de tarea'};box.append(view)}
 let del=document.createElement('button');del.className='danger';del.textContent='Eliminar';del.title='Eliminar tarea';const deleteOwnerId=cloudUser?.id||null,deleteGeneration=msbAccountContextGeneration;del.onclick=async()=>{if(!await msbConfirm('¿Eliminar definitivamente esta tarea de todos tus dispositivos?'))return;if(deleteGeneration!==msbAccountContextGeneration||(cloudUser?.id||null)!==deleteOwnerId||!tasks.includes(t))return;const previousQueue=readDeletionQueue(deleteOwnerId),tombstones=previousQueue.slice();if(t.cloudId||t.client_uid)tombstones.push({cloudId:t.cloudId||null,client_uid:t.client_uid||null});if(!writeDeletionQueue(tombstones,deleteOwnerId))return;const remaining=tasks.filter(x=>x!==t);if(!writeForUser('msb_tasks',remaining,deleteOwnerId)){writeDeletionQueue(previousQueue,deleteOwnerId);return;}tasks=remaining;selectedTaskIds.delete(String(t.id));renderTasks();if(deleteOwnerId){await cloudSyncAll();}else cloudMessage('Tarea eliminada de este dispositivo. Se borrará de la nube al volver a conectarte.')};d.append(pick,c,box,del);$('taskList').append(d)});
 const rail=$("railTaskList");if(rail){rail.innerHTML='';const pending=tasks.filter(t=>!t.done).slice(0,8);if(!pending.length)rail.innerHTML='<p class="muted small">No tienes pendientes abiertos. ¡Buen trabajo!</p>';else pending.forEach(t=>{const item=document.createElement('div');item.className='rail-task';const title=document.createElement('b');title.textContent=t.name;const meta=document.createElement('small');meta.textContent=[t.subject,t.date,t.due_time||t.dueTime].filter(Boolean).join(' · ')||'Sin fecha límite';item.append(title,meta);rail.append(item)})}
 updateTaskSelectionUI();
}
const selectedTaskIds=new Set();
function updateTaskSelectionUI(){const selected=tasks.filter(t=>selectedTaskIds.has(String(t.id)));const count=$('selectedTaskCount');if(count)count.textContent=selected.length+' seleccionados';const all=$('selectAllTasks');if(all){all.checked=tasks.length>0&&selected.length===tasks.length;all.indeterminate=selected.length>0&&selected.length<tasks.length}['completeSelectedTasks','reopenSelectedTasks','clearTaskSelection'].forEach(id=>{const b=$(id);if(b)b.disabled=!selected.length})}
function setSelectedTasksDone(done){const selected=tasks.filter(t=>selectedTaskIds.has(String(t.id)));if(!selected.length)return;const previous=selected.map(t=>({task:t,done:!!t.done,completedAt:t.completedAt??null}));const stamp=done?new Date().toISOString():null;selected.forEach(t=>{t.done=done;t.completedAt=stamp});if(!write('msb_tasks',tasks)){previous.forEach(x=>{x.task.done=x.done;x.task.completedAt=x.completedAt});renderTasks();return;}renderTasks();if(cloudUser){cloudMessage('Guardando '+selected.length+' cambio(s)…');scheduleCloudSync(250)}else cloudMessage('Cambios guardados en este dispositivo. Inicia sesión para sincronizarlos.');}
$('selectAllTasks')?.addEventListener('change',e=>{selectedTaskIds.clear();if(e.target.checked)tasks.forEach(t=>selectedTaskIds.add(String(t.id)));renderTasks()});
$('completeSelectedTasks')?.addEventListener('click',()=>setSelectedTasksDone(true));$('reopenSelectedTasks')?.addEventListener('click',()=>setSelectedTasksDone(false));$('clearTaskSelection')?.addEventListener('click',()=>{selectedTaskIds.clear();renderTasks()});

let evidenceData=null,evidenceName='',evidenceSelectionGeneration=0;
$('chooseTaskFile').onclick=()=>$('taskEvidence').click();
$('takeTaskPhoto').onclick=()=>$('taskCamera').click();
$('taskCamera').onchange=()=>{if($('taskCamera').files?.[0]){const transfer=new DataTransfer();transfer.items.add($('taskCamera').files[0]);$('taskEvidence').files=transfer.files;$('taskEvidence').dispatchEvent(new Event('change'));}};
$('taskEvidence').onchange=async()=>{
 const selection=++evidenceSelectionGeneration,file=$('taskEvidence').files[0];
 evidenceData=null;evidenceName=file?.name||'';$('evidencePreview').replaceChildren();
 if(!file){$('addTask').disabled=false;return;}
 const info=document.createElement('div');info.textContent='Archivo seleccionado: '+file.name;$('evidencePreview').append(info);
 if(!file.type.startsWith('image/')&&!/\.(png|jpe?g|webp|gif)$/i.test(file.name)){
  evidenceName='';$('taskEvidence').value='';info.textContent='Las evidencias de tareas deben ser imágenes. Guarda el PDF en Biblioteca para conservarlo.';$('addTask').disabled=false;return;
 }
 $('addTask').disabled=true;
 const url=URL.createObjectURL(file);
 try{
  const data=await new Promise((resolve,reject)=>{
   const img=new Image();
   img.onload=()=>{try{const scale=Math.min(1,1400/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('El navegador no pudo preparar la evidencia.');ctx.drawImage(img,0,0,canvas.width,canvas.height);const result=canvas.toDataURL('image/jpeg',.72);URL.revokeObjectURL(url);resolve(result);}catch(error){URL.revokeObjectURL(url);reject(error);}};
   img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No se pudo leer la imagen.'));};img.src=url;
  });
  if(selection!==evidenceSelectionGeneration||$('taskEvidence').files[0]!==file)return;
  evidenceData=data;const preview=document.createElement('img');preview.src=data;preview.style='display:block;max-width:100%;max-height:190px;border-radius:10px;margin-top:8px';$('evidencePreview').append(preview);
 }catch(error){if(selection===evidenceSelectionGeneration){evidenceData=null;evidenceName='';$('taskEvidence').value='';info.textContent='No se pudo preparar esta imagen como evidencia. Selecciona otra imagen o continúa sin adjunto.';}}
 finally{if(selection===evidenceSelectionGeneration)$('addTask').disabled=false;}
};
$('addTask').onclick=()=>{let name=$('taskName').value.trim();if(!name)return msbAlert('Escribe el nombre del pendiente.');const task={id:Date.now(),client_uid:crypto.randomUUID?crypto.randomUUID():('msb-'+Date.now()),name,subject:$('taskSubject').value.trim(),date:$('taskDate').value,due_time:$('taskDueTime').value||'',type:$('taskType').value,done:false,evidence:evidenceData,evidenceName};tasks.unshift(task);if(!write('msb_tasks',tasks)){tasks=tasks.filter(x=>x!==task);renderTasks();return;}scheduleCloudSync();$('taskName').value='';$('taskSubject').value='';$('taskDate').value='';$('taskDueTime').value='';$('taskEvidence').value='';$('evidencePreview').textContent='Puedes subir una captura de la plataforma virtual, WhatsApp, una pizarra o un documento.';evidenceData=null;evidenceName='';renderTasks()};
const classDayOrder=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
function classKind(c){return c.type||c.modality||'Por confirmar'}
function renderClasses(){
 if(typeof calendarRender==='function')calendarRender();
 const root=$('classList');root.innerHTML='';$('classCount').textContent=classes.length+' sesiones';
 if(!classes.length){root.textContent='Todavía no has agregado clases.';return;}
 const groups=new Map();
 classes.forEach(c=>{
  const key=(c.name||'Sin nombre').trim().toLocaleLowerCase('es')+'|'+classKind(c)+'|'+(c.start||'')+'|'+(c.end||'');
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c);
 });
 [...groups.values()].sort((a,b)=>(a[0].name||'').localeCompare(b[0].name||'','es')).forEach(sessions=>{
  sessions.sort((a,b)=>classDayOrder.indexOf(a.day)-classDayOrder.indexOf(b.day));
  const first=sessions[0],classOwnerId=cloudUser?.id||null,classGeneration=msbAccountContextGeneration,card=document.createElement('div');card.className='card';card.style.margin='10px 0';
  const head=document.createElement('div');head.className='row between';
  const title=document.createElement('div');title.style.flex='1';
  const name=document.createElement('strong');name.textContent=first.name||'Materia sin nombre';
  const kind=document.createElement('span');kind.className='pill';kind.textContent=classKind(first);
  title.append(name);head.append(title,kind);card.append(head);
  const days=document.createElement('div');days.className='class-days-vertical';days.style.cssText='display:flex;flex-direction:column;align-items:flex-start;gap:6px;margin:10px 0';
  sessions.forEach(c=>{const b=document.createElement('span');b.className='pill';b.textContent=c.day||'Día pendiente';days.append(b);});
  card.append(days);
  const time=document.createElement('div');time.className='muted small';time.textContent=(first.start||'Hora no definida')+(first.end?' – '+first.end:'');card.append(time);
  const actions=document.createElement('div');actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap;margin-top:12px';
  const edit=document.createElement('button');edit.className='secondary';edit.textContent='Editar materia';
  const remove=document.createElement('button');remove.className='danger';remove.textContent='Eliminar materia';
  actions.append(edit,remove);card.append(actions);
  remove.onclick=async()=>{
   if(!await msbConfirm('¿Eliminar '+(first.name||'esta materia')+' y todas sus sesiones ('+sessions.length+')?'))return;
   if(classGeneration!==msbAccountContextGeneration||(cloudUser?.id||null)!==classOwnerId||!sessions.every(session=>classes.includes(session)))return;
   const previousQueue=readForUser('msb_class_deletions',[],classOwnerId),nextQueue=previousQueue.slice();
   sessions.forEach(session=>{if(session.cloudId||session.client_uid)nextQueue.push({cloudId:session.cloudId||null,client_uid:session.client_uid||null});});
   if(!writeForUser('msb_class_deletions',nextQueue,classOwnerId))return;
   const ids=new Set(sessions.map(c=>c.id)),remaining=classes.filter(c=>!ids.has(c.id));
   if(!writeForUser('msb_classes',remaining,classOwnerId)){writeForUser('msb_class_deletions',previousQueue,classOwnerId);return;}
   classes=remaining;renderClasses();if(classOwnerId)scheduleCloudSync(0);
  };
  edit.onclick=()=>{
   if(card.querySelector('.class-edit-panel'))return;
   const panel=document.createElement('div');panel.className='class-edit-panel';panel.style.cssText='border-top:1px solid var(--line);margin-top:12px;padding-top:12px';
   const addField=(labelText,el)=>{const l=document.createElement('label');l.textContent=labelText;panel.append(l,el);};
   const nameInput=document.createElement('input');nameInput.value=first.name||'';addField('Nombre de la materia',nameInput);
   const dayWrap=document.createElement('div');dayWrap.className='row';dayWrap.style.cssText='gap:8px;flex-wrap:wrap;margin:8px 0';
   const selectedDays=new Set(sessions.map(c=>c.day));
   ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'].forEach(d=>{
    const l=document.createElement('label');l.style.cssText='display:flex;align-items:center;gap:4px';
    const cb=document.createElement('input');cb.type='checkbox';cb.value=d;cb.checked=selectedDays.has(d);l.append(cb,document.createTextNode(d.slice(0,3)));dayWrap.append(l);
   });
   addField('Días de clase',dayWrap);
   const startInput=document.createElement('input');startInput.type='time';startInput.value=first.start||'';addField('Hora de inicio',startInput);
   const endInput=document.createElement('input');endInput.type='time';endInput.value=first.end||'';addField('Hora de finalización',endInput);
   const typeSelect=document.createElement('select');
   ['Presencial','Virtual','Laboratorio','Por confirmar'].forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;typeSelect.append(o)});
   typeSelect.value=classKind(first);addField('Tipo de sesión',typeSelect);
   const buttons=document.createElement('div');buttons.className='row';buttons.style.cssText='gap:8px;margin-top:12px';
   const save=document.createElement('button');save.textContent='Guardar cambios';
   const cancel=document.createElement('button');cancel.className='secondary';cancel.textContent='Cancelar';buttons.append(save,cancel);panel.append(buttons);card.append(panel);
   cancel.onclick=()=>panel.remove();
   save.onclick=()=>{
    const newName=nameInput.value.trim(),newStart=startInput.value,newEnd=endInput.value;
    const days=Array.from(dayWrap.querySelectorAll('input:checked')).map(x=>x.value);
    if(!newName)return msbAlert('Escribe el nombre de la materia.');
    if(!days.length)return msbAlert('Selecciona al menos un día.');
    if(!newEnd)return msbAlert('Indica la hora de finalización.');
    if(newStart&&newEnd<=newStart)return msbAlert('La hora de finalización debe ser posterior a la de inicio.');
    if(classGeneration!==msbAccountContextGeneration||(cloudUser?.id||null)!==classOwnerId||!sessions.every(session=>classes.includes(session)))return;
    const oldByDay=new Map(sessions.map(c=>[c.day,c])),retained=[];
    days.forEach(day=>{
     const old=oldByDay.get(day);
     if(old)retained.push({...old,name:newName,start:newStart,end:newEnd,type:typeSelect.value});
     else retained.push({id:Date.now()+Math.random(),client_uid:msbNewUid(),name:newName,day,start:newStart,end:newEnd,type:typeSelect.value});
    });
    const removed=sessions.filter(c=>!days.includes(c.day)),previousQueue=readForUser('msb_class_deletions',[],classOwnerId),nextQueue=previousQueue.slice();
    removed.forEach(session=>{if(session.cloudId||session.client_uid)nextQueue.push({cloudId:session.cloudId||null,client_uid:session.client_uid||null});});
    if(!writeForUser('msb_class_deletions',nextQueue,classOwnerId))return;
    const sessionIds=new Set(sessions.map(c=>c.id)),nextClasses=classes.filter(c=>!sessionIds.has(c.id)).concat(retained);
    if(!writeForUser('msb_classes',nextClasses,classOwnerId)){writeForUser('msb_class_deletions',previousQueue,classOwnerId);return;}
    classes=nextClasses;renderClasses();if(classOwnerId)scheduleCloudSync(0);
   };
  };
  root.append(card);
 });
}
$('addClass').onclick=()=>{
 let name=$('className').value.trim(),start=$('classStart').value,end=$('classEnd').value;
 const days=Array.from(document.querySelectorAll('input[name="classDays"]:checked')).map(x=>x.value);
 if(!name||!end)return msbAlert('Completa la materia y la hora de finalización.');
 if(!days.length)return msbAlert('Selecciona al menos un día de clase.');
 if(start&&end<=start)return msbAlert('La hora de finalización debe ser posterior a la de inicio.');
 const type=$('classType').value,added=days.map(day=>({id:Date.now()+Math.random(),client_uid:msbNewUid(),name,day,start,end,type}));
 classes.push(...added);if(!write('msb_classes',classes)){classes=classes.filter(item=>!added.includes(item));renderClasses();return;}if(cloudUser)scheduleCloudSync(250);
 $('className').value='';$('classStart').value='';$('classEnd').value='';
 document.querySelectorAll('input[name="classDays"]').forEach(x=>x.checked=false);
 renderClasses();
 renderStudyRail();
};

// Calendario académico visual: utiliza las clases y pendientes de la cuenta activa.
let calendarCursor=new Date();calendarCursor.setHours(0,0,0,0);
let calendarMode='week',calendarSelectedDate=new Date();calendarSelectedDate.setHours(0,0,0,0);
const calendarDayNames=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const calendarPad=n=>String(n).padStart(2,'0');
const calendarISO=d=>d.getFullYear()+'-'+calendarPad(d.getMonth()+1)+'-'+calendarPad(d.getDate());
function calendarMonday(d){const x=new Date(d);const delta=(x.getDay()+6)%7;x.setDate(x.getDate()-delta);return x}
function calendarTypeClass(type){const t=(type||'').toLowerCase();return t.includes('virtual')?'virtual':t.includes('laboratorio')?'lab':'inperson'}
function calendarRender(){
 const weekStart=calendarMonday(calendarCursor),weekDates=Array.from({length:7},(_,i)=>{const d=new Date(weekStart);d.setDate(d.getDate()+i);return d});
 const fmt=d=>d.toLocaleDateString('es-HN',{day:'numeric',month:'short'}),rangeEnd=weekDates[6];
 $('calendarRange').textContent=calendarMode==='day'?calendarSelectedDate.toLocaleDateString('es-HN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):calendarMode==='week'?fmt(weekDates[0])+' – '+fmt(rangeEnd):calendarCursor.toLocaleDateString('es-HN',{month:'long',year:'numeric'});
 $('calendarWeek').classList.toggle('hidden',calendarMode==='month');$('calendarMonth').classList.toggle('hidden',calendarMode!=='month');$('calendarDays').classList.toggle('hidden',calendarMode==='day');
 ['Day','Week','Month'].forEach(mode=>{const b=$('calendar'+mode+'Mode');if(b){const active=calendarMode===mode.toLowerCase();b.classList.toggle('active',active);b.classList.toggle('secondary',!active)}});
 const picker=$('calendarDatePicker');if(picker&&picker.value!==calendarISO(calendarSelectedDate))picker.value=calendarISO(calendarSelectedDate);
 if(calendarMode!=='month'){
  if(calendarMode==='week')$('calendarDays').innerHTML=weekDates.map(d=>{const selected=calendarISO(d)===calendarISO(calendarSelectedDate),today=calendarISO(d)===calendarISO(new Date());return `<button class="calendar-day ${selected?'selected':''}" data-date="${calendarISO(d)}">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][(d.getDay()+6)%7]}<strong>${d.getDate()}</strong>${today?'<small>Hoy</small>':''}</button>`}).join('');
  if(calendarMode==='week')$('calendarDays').querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{calendarSelectedDate=new Date(b.dataset.date+'T00:00:00');calendarRender()});
  const dayName=calendarDayNames[calendarSelectedDate.getDay()],dayClasses=classes.filter(c=>c.day===dayName).sort((a,b)=>(a.start||'').localeCompare(b.start||'')),dayTasks=tasks.filter(t=>t.date===calendarISO(calendarSelectedDate)&&!t.done);
  let items=dayClasses.map(c=>({kind:calendarTypeClass(classKind(c)),time:(c.start||'--:--')+' – '+(c.end||'--:--'),name:c.name||'Actividad',meta:classKind(c)}));items.push(...dayTasks.map(t=>({kind:'due',time:t.due_time||t.dueTime||'Por entregar',name:t.name,meta:[t.subject,t.type].filter(Boolean).join(' · ')})));items.sort((a,b)=>a.time.localeCompare(b.time));
  $('calendarEvents').innerHTML=items.length?items.map(x=>`<div class="calendar-event ${x.kind}"><time>${escapeCalendarText(x.time)}</time><div><b>${escapeCalendarText(x.name)}</b><small>${escapeCalendarText(x.meta||'')}</small></div></div>`).join(''):'<div class="muted small" style="padding:12px">No tienes actividades registradas para este día.</div>';
  $('calendarEmptyHint').textContent=calendarMode==='day'?'Vista diaria: consulta las actividades de la fecha seleccionada.':'Selecciona un día para consultar sus clases y actividades.';
 }else{
  const year=calendarCursor.getFullYear(),month=calendarCursor.getMonth(),first=new Date(year,month,1),offset=(first.getDay()+6)%7,days=new Date(year,month+1,0).getDate();let cells=['L','M','X','J','V','S','D'].map(x=>`<div class="month-cell" style="min-height:auto;text-align:center;font-weight:700">${x}</div>`).join('');
  for(let i=0;i<offset;i++)cells+='<div class="month-cell" style="opacity:.25"></div>';
  for(let n=1;n<=days;n++){const d=new Date(year,month,n),iso=calendarISO(d),hasClass=classes.some(c=>c.day===calendarDayNames[d.getDay()]),hasTask=tasks.some(t=>t.date===iso&&!t.done),today=iso===calendarISO(new Date()),selected=iso===calendarISO(calendarSelectedDate);cells+=`<button class="month-cell ${today?'today':''} ${selected?'selected':''}" data-date="${iso}"><span class="month-num">${n}</span>${hasClass?'<i class="month-mark"></i>':''}${hasTask?'<i class="month-mark" style="background:#ff6fba"></i>':''}</button>`}
  $('calendarMonth').innerHTML=cells;$('calendarMonth').querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{calendarSelectedDate=new Date(b.dataset.date+'T00:00:00');calendarCursor=new Date(calendarSelectedDate);calendarMode='day';calendarRender()});$('calendarEmptyHint').textContent='Selecciona un día para ver sus actividades. Los puntos indican clases y pendientes.';
 }
}

function escapeCalendarText(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('calendarPrev').onclick=()=>{if(calendarMode==='month')calendarCursor.setMonth(calendarCursor.getMonth()-1);else calendarSelectedDate.setDate(calendarSelectedDate.getDate()+(calendarMode==='week'?-7:-1));calendarCursor=new Date(calendarSelectedDate);calendarRender()};
$('calendarNext').onclick=()=>{if(calendarMode==='month')calendarCursor.setMonth(calendarCursor.getMonth()+1);else calendarSelectedDate.setDate(calendarSelectedDate.getDate()+(calendarMode==='week'?7:1));calendarCursor=new Date(calendarSelectedDate);calendarRender()};
$('calendarToday').onclick=()=>{calendarCursor=new Date();calendarCursor.setHours(0,0,0,0);calendarSelectedDate=new Date(calendarCursor);calendarRender()};
$('calendarDayMode').onclick=()=>{calendarMode='day';calendarRender()};
$('calendarWeekMode').onclick=()=>{calendarMode='week';calendarCursor=new Date(calendarSelectedDate);calendarRender()};
$('calendarMonthMode').onclick=()=>{calendarMode='month';calendarCursor=new Date(calendarSelectedDate);calendarRender()};
$('calendarDatePicker').onchange=e=>{if(!e.target.value)return;calendarSelectedDate=new Date(e.target.value+'T00:00:00');calendarCursor=new Date(calendarSelectedDate);calendarMode='day';calendarRender()};

function renderTopics(){
 const root=$('topicList');root.innerHTML='';
 if(!topics.length){root.textContent='Todavía no hay temas registrados. Agrega un curso o guarda tu primer tema.';return;}
 // Garantiza identificadores estables para sincronizar el progreso de cada tema.
 topics.forEach(t=>{if(!t.client_uid)t.client_uid=msbNewUid();if(!Number.isFinite(Number(t.progress)))t.progress=0;});
 const groups=new Map();
 classes.forEach(c=>{const name=(c.name||'').trim();if(name&&!groups.has(name))groups.set(name,[]);});
 topics.forEach((t,index)=>{const name=(t.subject||'Aprendizaje general').trim()||'Aprendizaje general';if(!groups.has(name))groups.set(name,[]);groups.get(name).push({t,index});});
 groups.forEach((items,name)=>{
  const values=items.map(x=>Math.max(0,Math.min(100,Number(x.t.progress)||0)));
  const courseProgress=Math.round(values.reduce((a,b)=>a+b,0)/(values.length||1));
  const course=document.createElement('section');course.className='study-course-card';
  const head=document.createElement('div');head.className='study-course-head';
  const title=document.createElement('div');const h=document.createElement('h3');h.textContent=name;const sub=document.createElement('span');sub.className='muted small';sub.textContent=items.length+' tema'+(items.length===1?'':'s');title.append(h,sub);
  const pct=document.createElement('strong');pct.className='study-course-percent';pct.textContent=courseProgress+'%';head.append(title,pct);course.append(head);
  const bar=document.createElement('div');bar.className='study-progress';const fill=document.createElement('span');fill.style.width=courseProgress+'%';bar.append(fill);course.append(bar);
  const label=document.createElement('div');label.className='muted small study-course-caption';label.textContent='Progreso general del curso';course.append(label);
  if(!items.length){const empty=document.createElement('div');empty.className='muted small';empty.textContent='Todavía no hay temas en esta clase. Agrega el primer tema para comenzar a medir tu progreso.';course.append(empty);}
  items.forEach(({t,index})=>{
   const value=Math.max(0,Math.min(100,Number(t.progress)||0));
   const item=document.createElement('article');item.className='study-topic-item';
   const top=document.createElement('div');top.className='row between study-topic-top';const topicName=document.createElement('b');topicName.textContent=t.topic||'Tema sin título';const topicPct=document.createElement('span');topicPct.className='study-topic-percent';topicPct.textContent=value+'%';top.append(topicName,topicPct);item.append(top);
   const track=document.createElement('div');track.className='study-progress topic-track';const trackFill=document.createElement('span');trackFill.style.width=value+'%';track.append(trackFill);item.append(track);
   const controls=document.createElement('div');controls.className='study-topic-controls';const range=document.createElement('input');range.type='range';range.min='0';range.max='100';range.step='5';range.value=String(value);range.setAttribute('aria-label','Progreso de '+(t.topic||'tema'));
   range.addEventListener('input',()=>{topicPct.textContent=range.value+'%';trackFill.style.width=range.value+'%';});
   range.addEventListener('change',()=>{const previous=topics[index].progress;topics[index].progress=Number(range.value);if(!write('msb_topics',topics)){topics[index].progress=previous;renderTopics();return;}if(cloudUser)scheduleCloudSync(300);renderTopics();});
   const done=document.createElement('button');done.type='button';done.className=value>=100?'secondary study-done':'study-mark-done';done.textContent=value>=100?'✓ Completado':'Marcar completo';done.addEventListener('click',()=>{const previous=topics[index].progress;topics[index].progress=value>=100?0:100;if(!write('msb_topics',topics)){topics[index].progress=previous;renderTopics();return;}if(cloudUser)scheduleCloudSync(250);renderTopics();});
   controls.append(range,done);item.append(controls);
   if(t.files){const source=document.createElement('div');source.className='muted small';source.textContent=t.files+' archivo(s) de origen';item.append(source);}
   if(t.outline){const details=document.createElement('details');details.className='study-outline-details';const summary=document.createElement('summary');summary.textContent='Ver contenido del tema';const pre=document.createElement('pre');pre.textContent=t.outline;details.append(summary,pre);item.append(details);}
   course.append(item);
  });
  root.append(course);
 });
 renderStudyRail();
}
let selectedStudyCourse = "";
function renderStudyRail(){
 const box=$("railStudyCourses");if(!box)return;box.innerHTML="";
 const groups=new Map();
 classes.forEach(c=>{const n=(c.name||"Sin materia").trim();if(n&&!groups.has(n))groups.set(n,[])});
 topics.forEach(t=>{const n=(t.subject||"Aprendizaje general").trim()||"Aprendizaje general";if(!groups.has(n))groups.set(n,[]);groups.get(n).push(t)});
 const workspace=$("studyCourseWorkspace");
 if(!groups.size){
  box.innerHTML='<p class="muted small">Aún no tienes materias. Agrega una clase o tema para comenzar.</p>';
  if(workspace)workspace.innerHTML='<div class="study-workspace-empty"><span>📚</span><h3>Tu espacio de estudio</h3><p class="muted">Agrega una materia o guarda tu primer tema para comenzar.</p></div>';
  return;
 }
 if(!selectedStudyCourse || !groups.has(selectedStudyCourse)) selectedStudyCourse=groups.keys().next().value;
 groups.forEach((items,name)=>{
  const pct=items.length?Math.round(items.reduce((a,t)=>a+Math.max(0,Math.min(100,Number(t.progress)||0)),0)/items.length):0;
  const card=document.createElement("button");card.type="button";card.className="rail-course rail-course-select"+(selectedStudyCourse===name?" active":"");card.setAttribute("aria-pressed",String(selectedStudyCourse===name));card.style.width="100%";card.style.textAlign="left";
  const head=document.createElement("div");head.className="rail-course-head";const label=document.createElement("b");label.textContent=name;const value=document.createElement("strong");value.textContent=pct+"%";head.append(label,value);
  const track=document.createElement("div");track.className="study-progress";const fill=document.createElement("span");fill.style.width=pct+"%";track.append(fill);
  const sub=document.createElement("span");sub.className="muted small";sub.textContent=items.length+" tema(s) registrado(s)";
  card.append(head,track,sub);card.addEventListener("click",()=>{selectedStudyCourse=name;renderStudyRail();});box.append(card);
 });
 if(!workspace)return;
 workspace.innerHTML="";
 const name=selectedStudyCourse;const selected=topics.map((t,index)=>({t,index})).filter(x=>((x.t.subject||"Aprendizaje general").trim()||"Aprendizaje general")===name);
 const courseItems=groups.get(name)||[];
 const pct=courseItems.length?Math.round(courseItems.reduce((a,t)=>a+Math.max(0,Math.min(100,Number(t.progress)||0)),0)/courseItems.length):0;
 const header=document.createElement("div");header.className="study-workspace-header";
 const titleWrap=document.createElement("div");const title=document.createElement("h3");title.textContent=name;const subtitle=document.createElement("p");subtitle.className="muted small";subtitle.textContent=selected.length+" temas guardados · Espacio de aprendizaje";titleWrap.append(title,subtitle);
 const percentage=document.createElement("strong");percentage.className="study-course-percent";percentage.textContent=pct+"%";header.append(titleWrap,percentage);workspace.append(header);
 const bar=document.createElement("div");bar.className="study-progress";const fill=document.createElement("span");fill.style.width=pct+"%";bar.append(fill);workspace.append(bar);
 const intro=document.createElement("p");intro.className="muted small";intro.textContent="Contenido de la materia";workspace.append(intro);
 if(!selected.length){const empty=document.createElement("div");empty.className="study-workspace-empty";empty.innerHTML='<span>📝</span><h3>Aún no hay temas en esta materia</h3><p class="muted">Agrega material o crea tu primer temario desde el botón superior.</p>';workspace.append(empty);return;}
 selected.forEach(({t,index})=>{
  const item=document.createElement("article");item.className="study-workspace-topic";
  const top=document.createElement("div");top.className="row between study-topic-top";const topicName=document.createElement("b");topicName.textContent=t.topic||"Tema sin título";const topicPct=document.createElement("span");topicPct.className="study-topic-percent";topicPct.textContent=Math.max(0,Math.min(100,Number(t.progress)||0))+"%";top.append(topicName,topicPct);item.append(top);
  const track=document.createElement("div");track.className="study-progress";const trackFill=document.createElement("span");trackFill.style.width=Math.max(0,Math.min(100,Number(t.progress)||0))+"%";track.append(trackFill);item.append(track);
  const controls=document.createElement("div");controls.className="study-topic-controls";const range=document.createElement("input");range.type="range";range.min="0";range.max="100";range.step="5";range.value=String(Math.max(0,Math.min(100,Number(t.progress)||0)));range.setAttribute("aria-label","Progreso de "+(t.topic||"tema"));
  range.addEventListener("input",()=>{topicPct.textContent=range.value+"%";trackFill.style.width=range.value+"%";});
  range.addEventListener("change",()=>{const previous=topics[index].progress;topics[index].progress=Number(range.value);if(!write("msb_topics",topics)){topics[index].progress=previous;renderTopics();return;}if(cloudUser)scheduleCloudSync(300);renderTopics();});
  const done=document.createElement("button");done.type="button";done.className=Number(t.progress)>=100?"secondary study-done":"study-mark-done";done.textContent=Number(t.progress)>=100?"✓ Completado":"Marcar completo";done.addEventListener("click",()=>{const previous=topics[index].progress;topics[index].progress=Number(t.progress)>=100?0:100;if(!write("msb_topics",topics)){topics[index].progress=previous;renderTopics();return;}if(cloudUser)scheduleCloudSync(250);renderTopics();});
  controls.append(range,done);item.append(controls);
  if(t.files){const source=document.createElement("div");source.className="muted small";source.textContent=t.files+" archivo(s) de origen";item.append(source);}
  if(t.outline){const details=document.createElement("details");details.className="study-outline-details";const summary=document.createElement("summary");summary.textContent="Ver contenido del temario";const pre=document.createElement("pre");pre.textContent=t.outline;details.append(summary,pre);item.append(details);}
  workspace.append(item);
 });
}
function renderVoiceRail(){
 const box=$("railVoiceClasses");if(!box)return;box.innerHTML="";const recs=window.msbCloudRecordingsCache||[];const groups=new Map();
 recs.forEach(r=>{const fromName=String(r.file_name||"").match(/^clase-(.+?)_\d{4}-\d{2}-\d{2}T/i)?.[1]?.replace(/_/g," ");const name=String(r.subject||r.class_name||r.course_name||fromName||"Sin materia asignada").trim();groups.set(name,(groups.get(name)||0)+1)});
 if(!groups.size)box.innerHTML='';
 else groups.forEach((count,name)=>{const row=document.createElement("div");row.className="rail-voice-item";const b=document.createElement("b");b.textContent=name;const span=document.createElement("span");span.textContent=count+" audio(s)";row.append(b,span);box.append(row)});
 const saved=read("msb_voice_transcripts",[]);const count=$("railVoiceTranscriptCount");if(count)count.textContent=String(saved.length);
}
function renderSavedVoiceTranscripts(){
 const box=$("savedVoiceTranscripts");if(!box)return;const query=String($("voiceTranscriptSearch")?.value||"").trim().toLocaleLowerCase("es");const saved=read("msb_voice_transcripts",[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));box.innerHTML="";
 const filtered=saved.filter(t=>(String(t.text||t.content||"")+" "+String(t.subject||"")).toLocaleLowerCase("es").includes(query));
 if(!filtered.length){box.innerHTML='<p class="muted small">'+(query?'No hay transcripciones que coincidan con esa búsqueda.':'Todavía no hay transcripciones guardadas.')+'</p>';renderVoiceRail();return;}
 filtered.forEach(t=>{const d=document.createElement("details");d.className="saved-transcript";const summary=document.createElement("summary");const date=t.created_at?new Date(t.created_at).toLocaleString():"Sin fecha";const subject=t.subject||String(t.text||t.content||"").match(/^\[Materia: ([^\]]+)\]\n/)?.[1]||"";summary.textContent=(subject?subject+" · ":"")+"Transcripción · "+date;const p=document.createElement("p");p.textContent=String(t.text||t.content||"").replace(/^\[Materia: [^\]]+\]\n/,"");d.append(summary,p);box.append(d)});renderVoiceRail();
}
$("voiceTranscriptSearch")?.addEventListener("input",renderSavedVoiceTranscripts);
$('saveTopic').onclick=()=>{let topic=$('topic').value.trim();if(!topic)return msbAlert('Escribe el título o tema.');let f=$('studyFiles').files.length;const record={id:Date.now()+Math.random(),client_uid:msbNewUid(),subject:$('subject').value,topic,files:f,progress:0};topics.unshift(record);if(!write('msb_topics',topics)){topics=topics.filter(item=>item!==record);renderTopics();return;}if(cloudUser)scheduleCloudSync(250);$('topic').value='';$('studyFiles').value='';renderTopics();msbAlert(cloudUser?'Tema registrado y enviado a sincronización.':'Tema registrado localmente. Inicia sesión para sincronizarlo.')};
let selectedMin=25,remaining=1500,interval=null;
function showTimer(){let m=Math.floor(remaining/60),s=remaining%60;$('timer').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')}
document.querySelectorAll('.duration').forEach(b=>b.onclick=()=>{if(interval)return;selectedMin=+b.dataset.min;remaining=selectedMin*60;document.querySelectorAll('.duration').forEach(x=>x.className=x===b?'duration':'secondary duration');showTimer()});
$('timerStart').onclick=()=>{if(interval){clearInterval(interval);interval=null;$('timerStart').textContent='Continuar';$('timerStatus').textContent='Sesión pausada.';return}if(remaining<=0)remaining=selectedMin*60;interval=setInterval(()=>{remaining--;showTimer();if(remaining<=0){clearInterval(interval);interval=null;$('timerStart').textContent='Iniciar';$('timerStatus').textContent='¡Sesión terminada! Tómate un descanso.';msbAlert('¡Terminaste tu sesión! Descansa un momento.')}},1000);$('timerStart').textContent='Pausar';$('timerStatus').textContent='Enfócate solo en esta tarea.'};
$('timerReset').onclick=()=>{clearInterval(interval);interval=null;remaining=selectedMin*60;showTimer();$('timerStart').textContent='Iniciar';$('timerStatus').textContent='Temporizador reiniciado.'};
let recorder=null,stream=null,chunks=[],recordMode='fragmento',startedAt=0,marks=[];
let msbRecordingGeneration=0,msbRecordingObjectUrls=new Set();
$('shortMode').onclick=()=>{if(recorder?.state==='recording')return;recordMode='fragmento';$('recordMode').textContent='Modo seleccionado: fragmento.'};
$('fullMode').onclick=()=>{if(recorder?.state==='recording')return;recordMode='clase completa';$('recordMode').textContent='Modo seleccionado: clase completa.'};
$('recordStart').onclick=async()=>{
 const ownerId=cloudUser?.id||null,recordingGeneration=msbRecordingGeneration;
 $('recordStart').disabled=true;
 let openedStream=null;
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('Este navegador no permite grabar audio desde esta página. Prueba en Chrome y abre el archivo desde un contexto compatible.');
  openedStream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(recordingGeneration!==msbRecordingGeneration||(cloudUser?.id||null)!==ownerId){openedStream.getTracks().forEach(track=>track.stop());return;}
  stream=openedStream;chunks=[];marks=[];$('markers').replaceChildren();
  const activeRecorder=new MediaRecorder(openedStream);recorder=activeRecorder;
  const isCurrentRecording=()=>recordingGeneration===msbRecordingGeneration&&(cloudUser?.id||null)===ownerId;
  const modeAtStart=recordMode;
  activeRecorder.ondataavailable=e=>{if(e.data.size&&isCurrentRecording())chunks.push(e.data);};
  activeRecorder.onstop=async()=>{
   if(!isCurrentRecording()){openedStream.getTracks().forEach(track=>track.stop());return;}
   try{
   const blob=new Blob(chunks,{type:activeRecorder.mimeType||'audio/webm'});
   const recordingMarks=marks.slice(),duration=Math.max(0,Math.round((Date.now()-startedAt)/1000));
   const classLabel=String($('voiceClassName')?.value||'').trim();
   const safeClass=classLabel?classLabel.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ _-]/g,'').replace(/\s+/g,'_')+'_':'sin_materia_';
   const filename='clase-'+safeClass+new Date().toISOString().replace(/[:.]/g,'-')+'.webm';
   const url=URL.createObjectURL(blob),a=document.createElement('a');msbRecordingObjectUrls.add(url);
   a.href=url;a.download=filename;a.textContent='Descargar grabación ('+modeAtStart+')';a.style.display='block';a.style.margin='8px 0';$('recordings').prepend(a);
   openedStream.getTracks().forEach(track=>track.stop());
   if(stream===openedStream)stream=null;
   $('recordStatus').textContent='Grabación lista. Transcribiendo con IA…';
   $('voiceTranscriptPanel').classList.remove('hidden');
   try{
    const transcript=await transcribeMSBAudio(blob);
    if(!isCurrentRecording())return;
    $('voiceTranscript').value=transcript;msbVoiceReviewContext=null;$("voiceTaskReview").replaceChildren();
    $('recordStatus').textContent=transcript?'Transcripción lista. Revísala y detecta tareas si corresponde.':'No se detectó voz clara en la grabación.';
   }catch(txErr){
    if(!isCurrentRecording())return;
    $('recordStatus').textContent='No se pudo transcribir: '+txErr.message+' La grabación descargada se conserva.';
   }
   if(ownerId&&isCurrentRecording()){
    try{
     const path=ownerId+'/'+crypto.randomUUID()+'.webm';
     const {error:upErr}=await cloudClient.storage.from('voice-recordings').upload(path,blob,{contentType:blob.type||'audio/webm',upsert:false});
     if(!isCurrentRecording())return;
     if(upErr)throw upErr;
     const {error:metaErr}=await cloudClient.from('voice_recordings').insert({user_id:ownerId,file_path:path,file_name:filename,recording_mode:modeAtStart,duration_seconds:duration,markers:recordingMarks});
     if(!isCurrentRecording())return;
     if(metaErr){await cloudClient.storage.from('voice-recordings').remove([path]);throw metaErr;}
     $('recordStatus').textContent='Grabación guardada en la nube. Ya podrás escucharla desde tu teléfono y computadora.';
     await loadCloudRecordings(ownerId);
    }catch(err){if(isCurrentRecording())$('recordStatus').textContent='No se pudo guardar en la nube: '+err.message+' Puedes descargar el audio como respaldo.';}
   }
   }finally{if(isCurrentRecording())$('recordStart').disabled=false;}
  };
  startedAt=Date.now();activeRecorder.start();
  $('recordStart').disabled=true;$('recordStop').disabled=false;$('markImportant').disabled=false;
  $('recordStatus').innerHTML='<span class="recording">● Grabando: '+modeAtStart+'</span>';
 }catch(e){
  openedStream?.getTracks().forEach(track=>track.stop());
  if(recordingGeneration===msbRecordingGeneration&&(cloudUser?.id||null)===ownerId){$('recordStart').disabled=false;msbAlert(e.message);}
 }
};
$('recordStop').onclick=()=>{if(recorder&&recorder.state==='recording'){recorder.stop();$('recordStop').disabled=true;$('markImportant').disabled=true;}};
$('markImportant').onclick=()=>{if(!recorder||recorder.state!=='recording')return;let sec=Math.floor((Date.now()-startedAt)/1000);let m=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');marks.push(m);let p=document.createElement('p');p.textContent='⭐ Momento importante · '+m;$('markers').append(p)};
function showAuthNotice(title,message,kind='error'){
 const modal=$("authNotice");if(!modal)return;
 $("authNoticeTitle").textContent=title;$("authNoticeText").textContent=message;
 $("authNoticeIcon").textContent=kind==='success'?'✓':kind==='email'?'✉':'!';
 modal.classList.toggle('success',kind==='success'||kind==='email');modal.classList.add('open');
}
$("authNoticeClose")?.addEventListener('click',()=>$("authNotice").classList.remove('open'));
$("authNotice")?.addEventListener('click',e=>{if(e.target.id==='authNotice')e.currentTarget.classList.remove('open')});
const authFeedback = (message) => {
  const el = $("authMessage");
  if (el) el.textContent = message;
};
let authRegistrationMode = false;
function showAuthChoice(mode) {
  $("authChoice").classList.toggle("hidden", !!mode);
  $("authForm").classList.toggle("hidden", !mode);
  setAuthRegistrationMode(mode === "register");
  $("authNameWrap").classList.toggle("hidden", mode !== "register");
  $("authFormTitle").textContent = mode === "register" ? "Crear mi cuenta" : "Iniciar sesión";
  $("authFormSubtitle").textContent = mode === "register" ? "Crea tu perfil para empezar a organizarte." : "Ingresa con el correo y contraseña de tu cuenta.";
  $("cloudSignIn").classList.toggle("hidden", mode === "register");
  $("cloudSignUp").classList.remove("hidden");
  $("cloudSignUp").textContent = mode === "register" ? "Crear mi cuenta" : "Crear cuenta";
  if (mode === "login") $("cloudSignUp").classList.add("hidden");
  if (mode === "register") $("cloudSignIn").classList.add("hidden");
  authFeedback(mode === "register" ? "Completa tu nombre, correo y contraseña." : "Ingresa con tus credenciales registradas.");
}
$("authChooseLogin")?.addEventListener("click",()=>showAuthChoice("login"));
$("authChooseRegister")?.addEventListener("click",()=>showAuthChoice("register"));
$("authBackChoice")?.addEventListener("click",()=>{showAuthChoice(null);$("cloudPassword").value="";$("cloudPasswordConfirm").value="";$("cloudFullName").value="";});
const setAuthRegistrationMode = (enabled) => {
  authRegistrationMode = enabled;
  $("confirmPasswordWrap").classList.toggle("hidden", !enabled);
  $("authCancelRegistration").classList.toggle("hidden", !enabled);
  $("cloudSignIn").classList.toggle("hidden", enabled);
  $("cloudSignUp").textContent = enabled ? "Crear mi cuenta" : "Crear cuenta";
  $("cloudPassword").autocomplete = enabled ? "new-password" : "current-password";
  $("cloudPasswordConfirm").value = "";
  $("cloudPasswordConfirm").required = enabled;
  authFeedback(enabled
    ? "Completa tu correo y contraseña. Luego repite la contraseña para verificar que coincidan."
    : "Inicia sesión o crea una cuenta para comenzar.");
};
const MSB_AUTH_REDIRECT_URL = "https://mi-segundo-cerebro-2e2.pages.dev/";
document.getElementById("cloudSignUp").onclick = async () => {
  if (!authRegistrationMode) { setAuthRegistrationMode(true); $("cloudPassword").focus(); return; }
  if (!cloudClient) return authFeedback("No se pudo conectar con el servicio de cuentas. Comprueba tu conexión e inténtalo de nuevo.");
  const email=$("cloudEmail").value.trim().toLowerCase();
  const fullName=$("cloudFullName")?.value.trim() || "";
  const password=$("cloudPassword").value;
  const confirmation=$("cloudPasswordConfirm").value;
  if (!fullName) return authFeedback("Escribe el nombre que aparecerá en tu perfil.");
  if (!email || !$("cloudEmail").checkValidity()) return authFeedback("Escribe una dirección de correo electrónico válida.");
  if (password.length < 8) return authFeedback("La contraseña debe tener al menos 8 caracteres.");
  if (password !== confirmation) return authFeedback("Las contraseñas no coinciden. Vuelve a escribirlas para continuar.");
  const button=$("cloudSignUp"); button.disabled=true; $("authResendConfirmation")?.classList.add("hidden"); authFeedback("Creando tu cuenta…");
  try {
    const { data, error } = await cloudClient.auth.signUp({
      email, password,
      options: { data: { full_name: fullName }, emailRedirectTo: MSB_AUTH_REDIRECT_URL }
    });
    if (error) throw error;
    if (data.session && data.user) {
      await cloudRefreshSession();
      setupTaskRealtime();
      await cloudSyncAll();
      $("cloudPassword").value=""; $("cloudPasswordConfirm").value="";
      showAuthNotice("Cuenta creada","Tu cuenta está activa y tu perfil quedó verificado en la nube.","success");
    } else if (data.user) {
      // Supabase creó la identidad, pero no hay sesión mientras el correo siga pendiente.
      // No intentamos escribir en profiles hasta que el usuario confirme e inicie sesión.
      $("cloudPassword").value=""; $("cloudPasswordConfirm").value="";
      setAuthRegistrationMode(false);
      $("authResendConfirmation")?.classList.remove("hidden");
      authFeedback("Cuenta creada. Falta confirmar el correo antes de iniciar sesión.");
      showAuthNotice("Confirma tu correo electrónico","Enviamos un enlace a "+email+". Ábrelo para confirmar tu dirección y después vuelve a MSB para iniciar sesión. Revisa Spam o Correo no deseado.","email");
    } else {
      throw new Error("Supabase no devolvió los datos esperados al crear la cuenta.");
    }
  } catch (e) {
    const message=String(e?.message||"No se pudo crear la cuenta.");
    authFeedback("No se pudo crear la cuenta: "+message);
    if (/already registered|already been registered|user already exists/i.test(message)) {
      $("authResendConfirmation")?.classList.remove("hidden");
      showAuthNotice("La cuenta ya existe","Si todavía no confirmaste el correo, puedes reenviar el enlace. Si ya lo confirmaste, vuelve a iniciar sesión.");
    }
  } finally { button.disabled=false; }
};

$("authResendConfirmation")?.addEventListener("click", async () => {
  const email=$("cloudEmail").value.trim().toLowerCase();
  if(!email || !$("cloudEmail").checkValidity()) return authFeedback("Escribe primero el correo con el que creaste la cuenta.");
  const button=$("authResendConfirmation"); button.disabled=true; authFeedback("Reenviando el correo de confirmación…");
  try {
    const { error } = await cloudClient.auth.resend({ type:"signup", email, options:{ emailRedirectTo:MSB_AUTH_REDIRECT_URL } });
    if(error) throw error;
    showAuthNotice("Correo reenviado","Si la cuenta necesita confirmación, Supabase enviará un nuevo enlace a "+email+". Revisa también Spam.","email");
    authFeedback("Solicitud de reenvío enviada.");
  } catch(e) { authFeedback("No se pudo reenviar el correo: "+(e.message||"Inténtalo de nuevo.")); }
  finally { button.disabled=false; }
});

document.getElementById("authCancelRegistration").onclick = () => {
  $("cloudPasswordConfirm").value = "";
  setAuthRegistrationMode(false);
};
const MSB_RECOVERY_COOLDOWN_KEY="msb_recovery_next_allowed_at";
let msbRecoveryCooldownTimer=null;
function msbRecoveryCooldownRemaining(){
  try{return Math.max(0,Number(sessionStorage.getItem(MSB_RECOVERY_COOLDOWN_KEY)||0)-Date.now());}catch{return 0;}
}
function msbStartRecoveryCooldown(ms=60000){
  const b=$("authForgotPassword");if(!b)return;
  const until=Date.now()+ms;
  try{sessionStorage.setItem(MSB_RECOVERY_COOLDOWN_KEY,String(until));}catch{}
  if(msbRecoveryCooldownTimer)clearInterval(msbRecoveryCooldownTimer);
  const original=b.dataset.originalLabel||(b.dataset.originalLabel=b.textContent.trim());
  const tick=()=>{
    const remaining=msbRecoveryCooldownRemaining();
    if(remaining<=0){clearInterval(msbRecoveryCooldownTimer);msbRecoveryCooldownTimer=null;b.disabled=false;b.textContent=original;return;}
    b.disabled=true;b.textContent="Espera "+Math.ceil(remaining/1000)+" s";
  };
  tick();msbRecoveryCooldownTimer=setInterval(tick,1000);
}
document.getElementById("authForgotPassword").onclick = async () => {
  const email=$("cloudEmail").value.trim();
  if(!email || !$("cloudEmail").checkValidity()) return showAuthNotice("Escribe tu correo","Primero escribe el correo electrónico asociado a tu cuenta. Te enviaremos un enlace para restablecer la contraseña.");
  if(!cloudClient) return showAuthNotice("Servicio no disponible","No se pudo conectar con el servicio de cuentas. Comprueba tu conexión e inténtalo de nuevo.");
  const remaining=msbRecoveryCooldownRemaining();
  if(remaining>0){msbStartRecoveryCooldown(remaining);return showAuthNotice("Espera antes de volver a solicitarlo","Por seguridad, espera "+Math.ceil(remaining/1000)+" segundos antes de pedir otro enlace.");}
  const b=$("authForgotPassword");b.disabled=true;authFeedback("Enviando enlace de recuperación…");
  try{
    const {error}=await cloudClient.auth.resetPasswordForEmail(email,{redirectTo:MSB_AUTH_REDIRECT_URL});
    if(error)throw error;
    msbStartRecoveryCooldown(60000);
    showAuthNotice("Revisa tu correo","Si existe una cuenta asociada a "+email+", recibirás un enlace para restablecer la contraseña. Revisa también Spam o Correo no deseado.",'email');
  }catch(e){
    const message=String(e?.message||"");
    if(/rate limit|email rate limit/i.test(message)){
      msbStartRecoveryCooldown(60000);
      showAuthNotice("Límite de correos alcanzado","Supabase ha limitado temporalmente el envío de correos. No sigas solicitando enlaces: espera a que se restablezca el límite. Para evitar este problema al publicar MSB, debemos configurar un servidor SMTP propio en Supabase.");
    }else{
      b.disabled=false;
      showAuthNotice("No se pudo enviar el enlace",message||"Inténtalo nuevamente.");
    }
  }
};
async function handleMSBAuthEvent(event) {
  if(event === "PASSWORD_RECOVERY") {
    $("authGate")?.classList.add("hidden");
    $("passwordRecoveryPanel")?.classList.remove("hidden");
    $("recoveryPasswordStatus").textContent = "Enlace validado. Ahora crea tu nueva contraseña.";
    $("recoveryPassword")?.focus();
  }
}
$("saveRecoveredPassword")?.addEventListener("click", async () => {
  const password=$("recoveryPassword").value, confirm=$("recoveryPasswordConfirm").value;
  const status=$("recoveryPasswordStatus");
  if(password.length < 8) { status.textContent="La contraseña debe tener al menos 8 caracteres."; return; }
  if(password !== confirm) { status.textContent="Las contraseñas no coinciden."; return; }
  const button=$("saveRecoveredPassword"); button.disabled=true; status.textContent="Actualizando contraseña…";
  try {
    const { error } = await cloudClient.auth.updateUser({ password });
    if(error) throw error;
    $("recoveryPassword").value=""; $("recoveryPasswordConfirm").value="";
    $("passwordRecoveryPanel").classList.add("hidden");
    showAuthNotice("Contraseña actualizada","Tu nueva contraseña quedó guardada. Ya puedes entrar a MSB.","success");
    await cloudRefreshSession();
  } catch(e) { status.textContent="No se pudo actualizar la contraseña: "+(e.message||"Inténtalo nuevamente."); }
  finally { button.disabled=false; }
});

document.getElementById("cloudSignIn").onclick = async () => {
  if (!cloudClient) return authFeedback("No se pudo conectar con el servicio de cuentas. Comprueba tu conexión e inténtalo de nuevo.");
  const email=$("cloudEmail").value.trim(), password=$("cloudPassword").value;
  if(!email || !password) return authFeedback("Escribe tu correo y contraseña.");
  const button=$("cloudSignIn"); button.disabled=true; authFeedback("Iniciando sesión…");
  try {
    const { error } = await cloudClient.auth.signInWithPassword({ email, password });
    if(error) throw error;
    await cloudRefreshSession();
    $("authResendConfirmation")?.classList.add("hidden");
    setupTaskRealtime();
    await cloudSyncAll();
  } catch (e) {
    const raw=String(e.message||'');
    if(/invalid login credentials|invalid password|email not confirmed/i.test(raw)){
      const unconfirmed=/email not confirmed/i.test(raw);
      showAuthNotice(unconfirmed?"Confirma tu correo":"Contraseña incorrecta",unconfirmed?"Tu cuenta todavía necesita confirmar el correo electrónico. Busca el mensaje de verificación y pulsa el enlace. Revisa también Spam o Correo no deseado.":"El correo o la contraseña no son correctos. Verifica tus datos e inténtalo nuevamente. Si olvidaste tu contraseña, utiliza la opción de recuperación.");
      authFeedback(unconfirmed?"Pendiente de confirmar correo.":"No pudimos validar tus credenciales.");
      if(unconfirmed) $("authResendConfirmation")?.classList.remove("hidden");
    } else { authFeedback("No se pudo iniciar sesión: " + raw); showAuthNotice("No se pudo iniciar sesión",raw||"Comprueba tu conexión e inténtalo de nuevo."); }
  }
  finally { button.disabled=false; }
};
$("saveProfileName")?.addEventListener("click", async () => {
  if (!cloudUser) return;
  const name = $("profileFullName").value.trim();
  if (!name) { $("profileStatus").textContent = "Escribe un nombre para tu perfil."; return; }
  const button = $("saveProfileName"); button.disabled = true; $("profileStatus").textContent = "Guardando…";
  try {
    const { data, error } = await cloudClient.auth.updateUser({ data: { full_name: name } });
    if (error) throw error;
    cloudUser = data.user || cloudUser;
    $("profileAvatar").textContent = name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
    $("cloudUser").textContent = name + " · " + cloudUser.email;
    const hello = document.querySelector("header .hello");
    if (hello) hello.textContent = "¡Hola, " + name.split(/\s+/)[0] + "! Vamos paso a paso.";
    $("profileStatus").textContent = "Nombre guardado en tu cuenta. Se mantendrá al volver a iniciar sesión.";
    $("profileNameLabel").textContent = "Nombre guardado: " + name;
    $("profileNameSaved").classList.remove("hidden");
    $("profileNameEditor").classList.add("hidden");
  } catch (e) { $("profileStatus").textContent = "No se pudo guardar: " + e.message; }
  finally { button.disabled = false; }
});
$("editProfileName")?.addEventListener("click",()=>{ $("profileNameSaved").classList.add("hidden"); $("profileNameEditor").classList.remove("hidden"); $("profileFullName").focus(); });

$("deleteAccountBtn")?.addEventListener("click", () => {
  if (!cloudUser) return;
  $("deleteConfirmStep").classList.remove("hidden");
  $("deleteFinalStep").classList.add("hidden");
  $("deleteAccountModalStatus").textContent = "";
  $("deleteAccountDialog").classList.add("open");
});
$("cancelDeleteAccount")?.addEventListener("click",()=>$("deleteAccountDialog").classList.remove("open"));
$("backDeleteAccount")?.addEventListener("click",()=>{ $("deleteFinalStep").classList.add("hidden"); $("deleteConfirmStep").classList.remove("hidden"); });
$("continueDeleteAccount")?.addEventListener("click",()=>{ $("deleteConfirmStep").classList.add("hidden"); $("deleteFinalStep").classList.remove("hidden"); });
$("confirmDeleteAccount")?.addEventListener("click", async () => {
  if (!cloudUser) return;
  const button = $("confirmDeleteAccount");
  button.disabled = true;
  $("deleteAccountModalStatus").textContent = "Verificando tu sesión y conectando con el servicio seguro…";
  try {
    const { data: sessionData, error: sessionError } = await cloudClient.auth.getSession();
    if (sessionError) throw sessionError;
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error("Tu sesión expiró. Inicia sesión nuevamente antes de eliminar la cuenta.");
    const endpoint = msbAIEndpoint();
    if (!endpoint) throw new Error("El servicio de MSB no está configurado en esta versión Preview.");
    let endpointUrl;
    try { endpointUrl = new URL(endpoint); } catch { throw new Error("La dirección de la API de MSB no es válida. Revisa la conexión del servicio de MSB."); }
    if (endpointUrl.protocol !== "https:") throw new Error("La API de MSB debe usar una dirección HTTPS segura.");
    let response;
    try {
      response = await fetch(endpointUrl.origin + endpointUrl.pathname.replace(/\/$/, "") + "/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ confirm: true })
      });
    } catch {
      throw new Error("No se pudo conectar con la API de MSB. Comprueba CORS y que el Worker permita el dominio de esta página. No se eliminó la cuenta.");
    }
    const payload = await response.json().catch(()=>({}));
    if (!response.ok || !payload.ok) throw new Error(payload.error || "El servicio no pudo completar la eliminación.");
    clearTimeout(cloudSyncTimer); cloudSyncQueued = false;
    const deletedUserId = cloudUser.id;
    for (const key of accountScopedKeys) localStorage.removeItem(key + "::" + deletedUserId);
    try {
      const db = await openMSBFileDB();
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(MSB_FILE_STORE,"readwrite");
        const store=tx.objectStore(MSB_FILE_STORE);
        const cursor=store.openCursor();
        cursor.onsuccess=()=>{
          const c=cursor.result;
          if(!c)return;
          if(c.value?.owner===deletedUserId)c.delete();
          c.continue();
        };
        tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
      });
      db.close();
    } catch (localErr) { console.warn("No se pudo limpiar la caché local de archivos:", localErr); }
    await cloudClient.auth.signOut();
    cloudUser = null; activeLocalUserId = null;
    $("deleteAccountDialog").classList.remove("open");
    await msbAlert("Tu cuenta y los datos asociados en la nube fueron eliminados.");
    location.reload();
  } catch (e) {
    $("deleteAccountModalStatus").textContent = e.message;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("cloudSignOut").onclick = async () => {
  clearTimeout(cloudSyncTimer);
  cloudSyncQueued = false;
  if(taskRealtimeChannel){
    await cloudClient.removeChannel(taskRealtimeChannel);
    taskRealtimeChannel=null;
  }
  const { error } = await cloudClient.auth.signOut();
  if(error){
    cloudMessage("No se pudo cerrar la sesión: " + error.message);
    return;
  }
  await cloudRefreshSession();
};
window.addEventListener("online", () => scheduleCloudSync(250));
document.addEventListener("visibilitychange", () => { if (!document.hidden) scheduleCloudSync(250); });
// Respaldo automático si el navegador mantuvo cambios pendientes en segundo plano.
window.setInterval(() => { if (cloudUser && !document.hidden) scheduleCloudSync(0); }, 30000);
// MSB 7.3.7: telemetría mínima y panel administrativo servido por el Worker.
const MSB7_AI_ENDPOINT = "https://msb-ai-api.cristiandanielrdgz02.workers.dev";
let msb7LastTelemetryAt = 0;
let msb7SessionRecordedFor = null;
let msb7TelemetrySent = [];
function msb7SafeRoute(){ return location.pathname.slice(0,120) || "/"; }
async function msb7SendTelemetry(type, severity="error", module="app", status=null, duration=null){
 if(!cloudClient || !cloudUser || !msbAIEndpoint()) return;
 const now=Date.now();
 if(type==="performance" && now-msb7LastTelemetryAt<1200) return;
 if(type==="performance") msb7LastTelemetryAt=now;
 if(type!=="session_start"){
  msb7TelemetrySent=msb7TelemetrySent.filter(x=>now-x.at<60000);
  if(msb7TelemetrySent.length>=5) return;
  if(msb7TelemetrySent.some(x=>x.key===type+"|"+module&&now-x.at<30000)) return;
  msb7TelemetrySent.push({at:now,key:type+"|"+module});
 }
 try{
  const {data}=await cloudClient.auth.getSession(); const token=data?.session?.access_token; if(!token)return;
  await fetch(msbAIEndpoint()+"/telemetry",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({event_type:type,severity,module,route:msb7SafeRoute(),http_status:Number.isInteger(status)?status:null,duration_ms:Number.isFinite(duration)?Math.max(0,Math.min(120000,duration)):null,app_version:"7.3.7"})});
 }catch(_){ /* La telemetría nunca debe interrumpir el uso de MSB. */ }
}
async function msb7RecordSession(){
 const userId=cloudUser?.id||null;
 if(!userId){msb7SessionRecordedFor=null;return;}
 if(msb7SessionRecordedFor===userId)return;
 msb7SessionRecordedFor=userId;
 await msb7SendTelemetry("session_start","info","app");
}
window.addEventListener("error",()=>msb7SendTelemetry("js_error","error","frontend"));
window.addEventListener("unhandledrejection",()=>msb7SendTelemetry("unhandled_rejection","error","frontend"));
window.addEventListener("online",()=>msb7SendTelemetry("performance","info","connectivity"));
let msb7AdminCheckGeneration = 0;
let msb7AdminCheckInFlight = null;
let msb7AdminCheckInFlightUserId = null;
let msb7AdminCheckInFlightContextGeneration = null;
async function msb7CheckAdmin(){
 const nav=document.getElementById("msbAdminNav"),panel=document.getElementById("msbAdmin"),userId=cloudUser?.id||null,contextGeneration=msbAccountContextGeneration;
 // No iniciar consultas duplicadas para la misma cuenta: auth puede emitir
 // varios eventos casi simultáneos al restaurar o renovar una sesión.
 if(userId&&msb7AdminCheckInFlight&&msb7AdminCheckInFlightUserId===userId&&msb7AdminCheckInFlightContextGeneration===contextGeneration)return msb7AdminCheckInFlight;
 const checkGeneration=++msb7AdminCheckGeneration;
 const isCurrent=()=>checkGeneration===msb7AdminCheckGeneration&&cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
 if(!nav||!userId||!cloudClient||!msbAIEndpoint()){
  msb7AdminAuthorizedUserId=null;msb7AdminCheckInFlight=null;msb7AdminCheckInFlightUserId=null;msb7AdminCheckInFlightContextGeneration=null;
  nav?.classList.add("hidden");panel?.classList.add("hidden");
  if(panel?.classList.contains("active"))showTab("home");
  return false;
 }
 msb7AdminAuthorizedUserId=null;
 nav.classList.add("hidden");
 const wasActive=!!panel?.classList.contains("active");
 panel?.classList.add("hidden");
 const run=async()=>{
  try{
   const {data,error}=await cloudClient.auth.getSession();
   if(!isCurrent())return false;
   if(error)throw error;
   if(data.session?.user?.id!==userId)return false;
   const token=data?.session?.access_token;if(!token)return false;
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),15000);
   let r;
   try{r=await fetch(msbAIEndpoint()+"/admin/stats",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});}
   finally{clearTimeout(timeout);}
   const d=await r.json().catch(()=>({}));
   // Ignorar respuestas antiguas si cambió la cuenta o comenzó una consulta nueva.
   if(!isCurrent())return false;
   if(!r.ok||!d.ok){nav.classList.add("hidden");panel?.classList.add("hidden");if(wasActive)showTab("home");return false;}
   if(!d.metrics||typeof d.metrics!=="object")throw new Error("El Worker devolvió métricas administrativas incompletas.");
   msb7AdminAuthorizedUserId=userId;
   nav.classList.remove("hidden");
   const put=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=String(v??"—");};
   put("admUsers",d.metrics.registered_users);put("admActive",d.metrics.active_users_30d);put("admErrors",d.metrics.errors_30d);put("admCritical",d.metrics.critical_events_30d);
   put("admAiTotal",d.metrics.ai_requests_30d);put("admAiCompleted",d.metrics.ai_completed_30d);put("admAiFailed",d.metrics.ai_failed_30d);put("admAiPending",d.metrics.ai_pending_30d);
   put("admStatus","Datos actualizados: "+new Date(d.generated_at).toLocaleString()+" · Rol: "+(d.admin_role||"administrador"));
   const svc=document.getElementById("admServices");if(svc)svc.textContent="Worker: conectado · Supabase: consultado · Watchdog: activo";
   const renderBreakdown=(id,rows,key)=>{const box=document.getElementById(id);if(!box)return;box.replaceChildren();if(!Array.isArray(rows)||!rows.length){box.textContent="Sin solicitudes registradas.";return;}rows.forEach(item=>{const row=document.createElement("div");row.className="task";row.textContent=String(item[key]||"sin registrar")+" · "+String(item.requests??0)+" solicitudes";box.append(row);});};
   renderBreakdown("admProviders",d.ai_by_provider,"provider");renderBreakdown("admModels",d.ai_by_model,"model");
   const list=document.getElementById("admIncidents");if(list){list.replaceChildren();if(!d.recent_events?.length){list.textContent="No hay incidentes registrados.";}else d.recent_events.forEach(ev=>{const row=document.createElement("div");row.className="task";const t=document.createElement("strong");t.textContent=ev.event_type+" · "+ev.severity;const m=document.createElement("div");m.className="muted small";m.textContent=[ev.module,ev.route,ev.http_status?"HTTP "+ev.http_status:null,new Date(ev.created_at).toLocaleString()].filter(Boolean).join(" · ");row.append(t,m);list.append(row);});}
   if(wasActive)panel?.classList.remove("hidden");
   return true;
  }catch(_){
   if(isCurrent()){
    msb7AdminAuthorizedUserId=null;nav.classList.add("hidden");panel?.classList.add("hidden");
    const st=document.getElementById("admStatus");if(st)st.textContent="No se pudo consultar el panel. Comprueba la conexión del Worker.";
    if(wasActive)showTab("home");
   }
   return false;
  }
 };
 const pending=run().finally(()=>{
  if(msb7AdminCheckInFlight===pending){msb7AdminCheckInFlight=null;msb7AdminCheckInFlightUserId=null;msb7AdminCheckInFlightContextGeneration=null;}
 });
 msb7AdminCheckInFlight=pending;
 msb7AdminCheckInFlightUserId=userId;
 msb7AdminCheckInFlightContextGeneration=contextGeneration;
 return pending;
}
document.getElementById("admRefresh")?.addEventListener("click",msb7CheckAdmin);

if (cloudClient) cloudClient.auth.onAuthStateChange((event, session) => {
  handleMSBAuthEvent(event);
  // Evita cambiar cloudUser antes de que cloudRefreshSession termine de aislar
  // los datos locales de la sesión anterior.
  setTimeout(async()=>{
    await cloudRefreshSession();
    await msb7RecordSession();
    await msb7CheckAdmin();
    if (cloudUser?.id === session?.user?.id && event === "SIGNED_IN") {
      setupTaskRealtime();
      scheduleCloudSync(250);
    }
  }, 0);
});


// MEMORIA DE VOZ EN LA NUBE: almacena audio privado y metadatos.
async function loadCloudRecordings(userId = cloudUser?.id){
  const contextGeneration=msbAccountContextGeneration;
  const isCurrent=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  const box=$("cloudRecordings");
  if(!box)return;
  if(!userId || !isCurrent()){box.innerHTML='<p class="muted small">Inicia sesión para ver tus grabaciones sincronizadas.</p>';return;}
  box.innerHTML="";
  const {data,error}=await cloudClient.from("voice_recordings").select("*").eq("user_id",userId).order("created_at",{ascending:false});
  if(!isCurrent())return;
  if(error){box.innerHTML='<p class="muted small">No se pudieron cargar las grabaciones: '+escapeHtml(error.message)+'</p>';return;}
  window.msbCloudRecordingsCache=data||[];renderVoiceRail();
  box.innerHTML="";
  if(!data?.length){box.innerHTML="";return;}
  for(const rec of data){
    const item=document.createElement("div");item.className="task";
    const info=document.createElement("div");info.style.flex="1";
    const title=document.createElement("strong");title.textContent=rec.file_name||"Grabación";
    const meta=document.createElement("p");meta.className="muted small";meta.textContent=(rec.recording_mode||"Audio")+" · "+Math.ceil((rec.duration_seconds||0)/60)+" min · "+new Date(rec.created_at).toLocaleString();
    info.append(title,meta);
    const {data:signed,error:sErr}=await cloudClient.storage.from("voice-recordings").createSignedUrl(rec.file_path,3600);
    if(!isCurrent())return; // No pintar datos ni URLs firmadas de una cuenta anterior.
    if(!sErr&&signed?.signedUrl){const audio=document.createElement("audio");audio.controls=true;audio.src=signed.signedUrl;audio.style.width="100%";audio.style.marginTop="8px";info.append(audio);}
    const del=document.createElement("button");del.className="danger";del.textContent="Eliminar";const recordingOwnerId=userId,recordingGeneration=contextGeneration;del.onclick=async()=>{if(!await msbConfirm("¿Eliminar esta grabación de todos tus dispositivos?"))return;if(cloudUser?.id!==recordingOwnerId||msbAccountContextGeneration!==recordingGeneration)return;const {error:dbErr}=await cloudClient.from("voice_recordings").delete().eq("id",rec.id).eq("user_id",recordingOwnerId);if(cloudUser?.id!==recordingOwnerId||msbAccountContextGeneration!==recordingGeneration)return;if(dbErr)return msbAlert(dbErr.message);const {error:stErr}=await cloudClient.storage.from("voice-recordings").remove([rec.file_path]);if(cloudUser?.id!==recordingOwnerId||msbAccountContextGeneration!==recordingGeneration)return;if(stErr)msbAlert("Se eliminó el registro, pero no el archivo: "+stErr.message);await loadCloudRecordings(recordingOwnerId);};
    item.append(info,del);box.append(item);
  }
}
$("uploadExistingAudio").addEventListener("click",async()=>{
  const file=$("existingAudio").files?.[0],userId=cloudUser?.id||null,contextGeneration=msbAccountContextGeneration;
  if(!file)return msbAlert("Selecciona primero un archivo de audio.");
  if(!userId)return msbAlert("Inicia sesión antes de subir el audio.");
  const button=$("uploadExistingAudio");
  const sameAccount=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
  try{
    button.disabled=true;
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const path=userId+"/"+crypto.randomUUID()+"-"+safeName;
    const {error:upErr}=await cloudClient.storage.from("voice-recordings").upload(path,file,{contentType:file.type||"audio/webm",upsert:false});
    if(!sameAccount())return;
    if(upErr)throw upErr;
    const {error:metaErr}=await cloudClient.from("voice_recordings").insert({
      user_id:userId,file_path:path,file_name:file.name,recording_mode:"audio importado",duration_seconds:0,markers:[]
    });
    if(!sameAccount())return;
    if(metaErr){await cloudClient.storage.from("voice-recordings").remove([path]);throw metaErr;}
    $("existingAudio").value="";
    await loadCloudRecordings(userId);
    if(!sameAccount())return;
    msbAlert("Audio guardado en la nube. Ya puedes abrirlo desde tus otros dispositivos.");
  }catch(e){if(sameAccount())msbAlert("No se pudo subir el audio: "+e.message);}
  finally{button.disabled=false;}
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

// LECTOR OCR DE IMÁGENES: extrae texto y propone campos editables.
let ocrSelectedFile = null;
let ocrEvidenceData = null,ocrPreviewUrl=null,ocrEvidenceSelectionGeneration=0;
const ocrDateFromText = (text) => {
  const iso = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return `${iso[1]}-${String(iso[2]).padStart(2,'0')}-${String(iso[3]).padStart(2,'0')}`;
  const dmy = text.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/);
  if (dmy) return `${dmy[3]}-${String(dmy[2]).padStart(2,'0')}-${String(dmy[1]).padStart(2,'0')}`;
  const months = {enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
  const named = text.toLowerCase().match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(20\d{2}))?\b/);
  if (named) {
    const year = Number(named[3] || new Date().getFullYear());
    return `${year}-${String(months[named[2]]).padStart(2,'0')}-${String(named[1]).padStart(2,'0')}`;
  }
  return "";
};
const ocrGuessSubject = (text) => {
  const m = text.match(/(?:asignatura|materia|clase)\s*[:\-]\s*([^\n,;]+)/i);
  if (m) return m[1].trim().slice(0,70);
  const known = ["Microbiología","Embriología","Fisiología","Enfermería","Investigación","Nutrición","Epidemiología","Anatomía","Histología","Semiología"];
  return known.find(s => new RegExp(s,"i").test(text)) || "";
};
const ocrGuessType = (text) => {
  if (/\b(examen|parcial|evaluaci[oó]n)\b/i.test(text)) return "Examen";
  if (/\b(proyecto|informe|investigaci[oó]n|exposici[oó]n|trabajo)\b/i.test(text)) return "Trabajo";
  if (/\b(lectura|leer|cap[ií]tulo)\b/i.test(text)) return "Lectura";
  return "Tarea";
};
const ocrGuessTitle = (text) => {
  const lines = text.split(/\n/).map(x=>x.replace(/\s+/g," ").trim()).filter(x=>x.length>5);
  const candidate = lines.find(x => /\b(tarea|actividad|asignaci[oó]n|trabajo|informe|proyecto|realizar|elaborar|entregar|investigar|examen|parcial)\b/i.test(x) && x.length>=12);
  const fallback = lines.find(x=>x.length>=18 && !/^(inicio|men[uú]|campus|bienvenid[oa]|inicio de sesi[oó]n)$/i.test(x));
  return (candidate || fallback || "").slice(0,150);
};
const makeOcrEvidence = async (file) => new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
    try{
      const scale=Math.min(1,1400/Math.max(img.width,img.height)),canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
      const ctx=canvas.getContext("2d");if(!ctx)throw new Error("El navegador no pudo preparar la imagen para la IA.");
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL("image/jpeg",.72);URL.revokeObjectURL(url);resolve(data);
    }catch(error){URL.revokeObjectURL(url);reject(error);}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("No se pudo leer la imagen."));};
  img.src=url;
});
// Evidencia visual avanzada para horarios complejos: vista general + 3 recortes ampliados.
// Los recortes se solapan para no cortar encabezados o filas entre segmentos.
const makeScheduleEvidence = async (file) => new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{
    try{
      const maxSide=2200, maxImageChars=Math.ceil(5.2*1024*1024);
      const encodeCrop=(sx,sy,sw,sh,upscale=true)=>{
        const scale=Math.min(maxSide/Math.max(sw,sh),upscale?3:1);
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(sw*scale)); canvas.height=Math.max(1,Math.round(sh*scale));
        const ctx=canvas.getContext('2d',{alpha:false}); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
        ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
        let quality=.86,data=canvas.toDataURL('image/jpeg',quality);
        while(data.length>maxImageChars&&quality>.62){quality-=.06;data=canvas.toDataURL('image/jpeg',quality);}
        if(data.length>maxImageChars)throw new Error('Uno de los recortes supera el límite de tamaño. Recorta la imagen y vuelve a intentarlo.');
        return data;
      };
      const overview=encodeCrop(0,0,img.width,img.height,false);
      const band=Math.ceil(img.height/3), overlap=Math.max(12,Math.round(band*.08)), tiles=[];
      for(let i=0;i<3;i++){const sy=Math.max(0,i*band-overlap),ey=Math.min(img.height,(i+1)*band+overlap);tiles.push(encodeCrop(0,sy,img.width,ey-sy,true));}
      URL.revokeObjectURL(url); resolve([overview,...tiles]);
    }catch(e){URL.revokeObjectURL(url);reject(e);}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No se pudo leer la imagen del horario.'));}; img.src=url;
});
function msbNormalizeScheduleDays(value){
  const raw=String(value||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const tokens=[['miercoles','Miércoles'],['miércoles','Miércoles'],['martes','Martes'],['jueves','Jueves'],['viernes','Viernes'],['domingo','Domingo'],['sabado','Sábado'],['lunes','Lunes'],['lun','Lunes'],['mar','Martes'],['mie','Miércoles'],['jue','Jueves'],['vie','Viernes'],['sab','Sábado'],['dom','Domingo'],['lu','Lunes'],['ma','Martes'],['mi','Miércoles'],['ju','Jueves'],['vi','Viernes'],['sa','Sábado'],['do','Domingo']].sort((a,b)=>b[0].length-a[0].length);
  const compact=raw.replace(/[^a-z]/g,'');
  const days=[];let i=0;
  while(i<compact.length){const hit=tokens.find(([key])=>compact.startsWith(key,i));if(!hit)return [];if(!days.includes(hit[1]))days.push(hit[1]);i+=hit[0].length;}
  return days;
}
function msbNormalizeScheduleDay(value){return msbNormalizeScheduleDays(value)[0]||'';}
function msbNormalizeScheduleTime(value){
  const v=String(value||'').trim().toUpperCase().replace(/\s+/g,'');
  if(!v)return '';
  let m=v.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(AM|PM)$/);
  if(m){let h=Number(m[1]);if(h<1||h>12||Number(m[2])>59)return '';if(m[3]==='AM'){if(h===12)h=0;}else if(h!==12)h+=12;return String(h).padStart(2,'0')+':'+m[2];}
  // Formato militar compacto: 0000–2359 (ej. 0630, 1300, 1745).
  m=v.match(/^(\d{3,4})$/);
  if(m){const digits=m[1].padStart(4,'0'),h=Number(digits.slice(0,2)),min=Number(digits.slice(2));if(h<24&&min<60)return digits.slice(0,2)+':'+digits.slice(2);return '';}
  m=v.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if(m&&Number(m[1])<24&&Number(m[2])<60)return String(Number(m[1])).padStart(2,'0')+':'+m[2];
  return '';
}
function msbNormalizeScheduleRows(classes,source){
  if(!Array.isArray(classes))return [];
  const rows=classes.flatMap(c=>{
    const days=msbNormalizeScheduleDays(c.day||c.day_name||c.dia);
    const name=String(c.name||c.subject||c.course||c.materia||c.activity||'').trim();
    const rawType=[c.type,c.modality,c.kind,c.session_type,c.table,c.table_type,c.category,c.modality_section,c.section_type,c.source_table].filter(Boolean).join(' ').toLowerCase();
    const type=/laborat|\blab\b/.test(rawType)?'Laboratorio':/virtual|online|en.linea|aula virtual/.test(rawType)?'Virtual':/presencial|in.person/.test(rawType)?'Presencial':'Por confirmar';
    const rowDays=days.length?days:[''];
    return rowDays.map(day=>({day,name,start:msbNormalizeScheduleTime(c.start||c.start_time||c.hora_inicio),end:msbNormalizeScheduleTime(c.end||c.end_time||c.hora_fin),type,selected:true,source,needsReview:!!c.needs_review||!day||!c.start&&!c.start_time&&!c.hora_inicio,sourceTable:c.source_table||c.table_type||c.table||''}));
  }).filter(c=>c.name&&(c.day||c.type==='Virtual'||c.type==='Laboratorio'));
  const seen=new Set();
  return rows.filter(c=>{const k=[c.day,c.name.toLowerCase(),c.start,c.end,c.type].join('|');if(seen.has(k))return false;seen.add(k);return true;});
}
// MSB Intelligence Cloud: todas las llamadas pasan por Cloudflare Worker.
const MSB_AI_ENDPOINT_KEY="msb_ai_endpoint_v1";
function msbAIEndpoint(){return String(MSB7_AI_ENDPOINT||"").trim().replace(/\/+$/,"");}
function setMSBAIStatus(label,ok=false){const b=$("aiStatus"),m=$("aiMessage");if(b){b.textContent=label;b.className=ok?"pill":"pill amber";}if(m)m.textContent=label;}
async function msbAuthToken(expectedUserId=cloudUser?.id){
  if(!cloudClient)throw new Error("No se pudo inicializar Supabase.");
  if(!expectedUserId)throw new Error("Inicia sesión en tu cuenta MSB antes de usar la IA.");
  const {data,error}=await cloudClient.auth.getSession();
  if(error)throw error;
  const sessionUserId=data.session?.user?.id||null;
  if(sessionUserId!==expectedUserId||cloudUser?.id!==expectedUserId)throw new Error("La cuenta cambió durante la operación. Vuelve a intentarlo desde tu sesión actual.");
  const token=data.session?.access_token;
  if(!token)throw new Error("Inicia sesión en tu cuenta MSB antes de usar la IA.");
  return token;
}
function dataUrlParts(dataUrl){
  const m=String(dataUrl||"").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if(!m)throw new Error("La imagen no tiene un formato compatible. Usa JPG, PNG o WebP.");
  return {mimeType:m[1],data:m[2]};
}
async function callMSBCloudAI({mode,instruction,imageData=null,imageDatas=null,sourceText=""}){
  const endpoint=msbAIEndpoint(),userId=cloudUser?.id||null;
  if(!endpoint)throw new Error("El servicio de IA todavía no está configurado. Falta publicar el Worker de Cloudflare.");
  if(!userId)throw new Error("Inicia sesión en tu cuenta MSB antes de usar la IA.");
  const accountGeneration=msbAccountContextGeneration;
  const token=await msbAuthToken(userId);
  if(cloudUser?.id!==userId||msbAccountContextGeneration!==accountGeneration)throw new Error("La cuenta cambió antes de enviar el material a la IA.");
  const images=(imageDatas|| (imageData?[imageData]:[])).map(dataUrlParts);
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),70000);const startedAt=Date.now();
  let response;try{response=await fetch(endpoint+"/analyze",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({mode,instruction,images,sourceText}),signal:controller.signal});}
  catch(fetchError){void msb7SendTelemetry("api_error","error","ai_analyze",null,Date.now()-startedAt);if(fetchError.name==='AbortError')throw new Error('La solicitud tardó demasiado. Tu material sigue disponible; vuelve a intentarlo.');throw fetchError;}finally{clearTimeout(timeout);}
  let payload={};try{payload=await response.json();}catch{}
  if(cloudUser?.id!==userId||msbAccountContextGeneration!==accountGeneration)throw new Error("La cuenta cambió durante el análisis. El resultado anterior se descartó.");
  if(!response.ok){
    void msb7SendTelemetry("api_error",response.status>=500?"error":"warning","ai_analyze",response.status,Date.now()-startedAt);
    if(payload.quota){
      window.msbAIUsage=payload.quota;
      const usageMessage=$("aiMessage");
      if(usageMessage)usageMessage.textContent="Consumo mensual: "+(payload.quota.used||0)+" de "+(payload.quota.limit||0)+" análisis. Plan: "+(payload.quota.plan||"free");
    }
    throw new Error(payload.error||("Servicio de IA respondió HTTP "+response.status));
  }
  if(payload.usage){
    window.msbAIUsage=payload.usage;
    const usageMessage=$("aiMessage");
    if(usageMessage)usageMessage.textContent="Uso mensual de IA: "+payload.usage.used+"/"+payload.usage.limit+" análisis · "+payload.usage.remaining+" disponibles.";
  }
  if(!payload.result||typeof payload.result!=="object")throw new Error("La IA no devolvió un resultado válido.");
  return payload.result;
}
async function transcribeMSBAudio(blob){
  const userId=cloudUser?.id||null,accountGeneration=msbAccountContextGeneration,token=await msbAuthToken(userId);
  if(cloudUser?.id!==userId||msbAccountContextGeneration!==accountGeneration)throw new Error("La cuenta cambió antes de transcribir el audio.");
  if(blob.size>20*1024*1024)throw new Error("La grabación supera 20 MB. Para transcribir clases largas, la dividiremos en fragmentos en una siguiente mejora.");
  const dataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(",")[1]||"");r.onerror=()=>reject(new Error("No se pudo preparar el audio."));r.readAsDataURL(blob);});
  if(cloudUser?.id!==userId||msbAccountContextGeneration!==accountGeneration)throw new Error("La cuenta cambió durante la preparación del audio.");
  const startedAt=Date.now();let response;
  try{response=await fetch(msbAIEndpoint()+"/transcribe",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({mimeType:blob.type||"audio/webm",data:dataUrl})});}
  catch(fetchError){void msb7SendTelemetry("api_error","error","audio_transcribe",null,Date.now()-startedAt);throw fetchError;}
  const payload=await response.json().catch(()=>({}));
  if(cloudUser?.id!==userId||msbAccountContextGeneration!==accountGeneration)throw new Error("La cuenta cambió durante la transcripción. El resultado se descartó.");
  if(!response.ok){void msb7SendTelemetry("api_error",response.status>=500?"error":"warning","audio_transcribe",response.status,Date.now()-startedAt);throw new Error(payload.error||("Transcripción respondió HTTP "+response.status));}
  if(payload.usage){window.msbAIUsage=payload.usage;const usageMessage=$("aiMessage");if(usageMessage)usageMessage.textContent="Uso mensual de IA: "+payload.usage.used+"/"+payload.usage.limit+" análisis · "+payload.usage.remaining+" disponibles.";}
  return payload.text||"";
}
let msbVoiceReviewContext=null;
$("voiceTranscript").addEventListener("input",()=>{msbVoiceReviewContext=null;$("voiceTaskReview").replaceChildren();});
function renderVoiceTaskReview(tasksFound,sourceText){
 msbVoiceReviewContext={ownerId:cloudUser?.id||null,generation:msbAccountContextGeneration,sourceText:String(sourceText||"").trim()};
 const host=$("voiceTaskReview");host.replaceChildren();
 if(!tasksFound.length){host.textContent="No encontré compromisos claros en la transcripción.";return;}
 const title=document.createElement("h3");title.textContent="Compromisos detectados · revisa antes de guardar";host.append(title);
 tasksFound.forEach((t,i)=>{
  const row=document.createElement("div");row.className="card";
  const check=document.createElement("input");check.type="checkbox";check.checked=true;check.dataset.index=i;
  const name=document.createElement("input");name.value=String(t.title||t.name||"");
  const subject=document.createElement("input");subject.placeholder="Materia";subject.value=String(t.subject||"");
  const date=document.createElement("input");date.type="date";date.value=/^\d{4}-\d{2}-\d{2}$/.test(t.due_date||"")?t.due_date:"";
  const time=document.createElement("input");time.type="time";time.value=/^([01]\d|2[0-3]):[0-5]\d$/.test(t.due_time||"")?t.due_time:"";
  const description=document.createElement("input");description.placeholder="Detalle o instrucciones";description.value=String(t.description||"");
  for(const [label,field] of [["Incluir",check],["Compromiso",name],["Materia",subject],["Fecha límite",date],["Hora límite",time],["Detalle",description]]){const wrap=document.createElement("label");wrap.textContent=label;wrap.append(field);row.append(wrap);}
  row.dataset.voiceTask="1";row._task=t;row._fields={check,name,subject,date,time,description};host.append(row);
 });
 const save=document.createElement("button");save.textContent="Guardar tareas seleccionadas";
 save.onclick=()=>{
  if(!msbVoiceReviewContext||msbVoiceReviewContext.generation!==msbAccountContextGeneration||msbVoiceReviewContext.ownerId!==(cloudUser?.id||null)||msbVoiceReviewContext.sourceText!==$("voiceTranscript").value.trim()){host.replaceChildren();msbVoiceReviewContext=null;return msbAlert("La sesión cambió. Vuelve a detectar los compromisos para guardarlos en la cuenta correcta.");}
  const previousTasks=tasks.slice();let added=0;
  host.querySelectorAll("[data-voice-task]").forEach(row=>{
   const f=row._fields;if(!f.check.checked||!f.name.value.trim())return;
   const t=row._task;tasks.unshift({id:Date.now()+Math.random(),client_uid:msbNewUid(),name:f.name.value.trim(),subject:f.subject.value.trim(),date:f.date.value||"",due_time:f.time.value||"",description:f.description.value.trim(),type:msbNormalizeTaskType(t.task_type),done:false});added++;
  });
  if(!added)return msbAlert("Selecciona al menos una tarea válida.");
  if(!write("msb_tasks",tasks)){tasks=previousTasks;renderTasks();return;}
  renderTasks();scheduleCloudSync(100);host.textContent="Se guardaron "+added+" tarea(s).";msbVoiceReviewContext=null;
 };
 host.append(save);
}
$("detectVoiceTasks").onclick=async()=>{
 const text=$("voiceTranscript").value.trim();if(!text)return msbAlert("Primero transcribe o pega una transcripción.");
 const requestOwner=cloudUser?.id||null,requestGeneration=msbAccountContextGeneration,requestText=text,b=$("detectVoiceTasks");
 b.disabled=true;b.textContent="Detectando compromisos…";
 try{
  const ai=await callMSBCloudAI({mode:"voice_tasks",sourceText:text,instruction:"Detecta tareas, entregas, lecturas y exámenes que el docente o estudiante mencione explícitamente. Conserva fechas, horas, materias y detalles solo si se dijeron claramente. No inventes datos."});
  if(requestOwner!==(cloudUser?.id||null)||requestGeneration!==msbAccountContextGeneration||requestText!==$("voiceTranscript").value.trim())return;
  renderVoiceTaskReview(Array.isArray(ai.tasks)?ai.tasks:[],requestText);
 }catch(e){if(requestOwner===(cloudUser?.id||null)&&requestGeneration===msbAccountContextGeneration&&requestText===$("voiceTranscript").value.trim())msbAlert("No se pudieron detectar tareas: "+e.message);}
 finally{b.disabled=false;b.textContent="Detectar tareas mencionadas";}
};
$("saveVoiceTranscript").onclick=()=>{const text=$("voiceTranscript").value.trim();if(!text)return msbAlert("No hay transcripción para guardar.");const saved=read("msb_voice_transcripts",[]);const subject=String($("voiceClassName")?.value||"").trim();saved.unshift({client_uid:msbNewUid(),created_at:new Date().toISOString(),subject,text:(subject?"[Materia: "+subject+"]\n":"")+text});if(!write("msb_voice_transcripts",saved.slice(0,50)))return;scheduleCloudSync(100);renderSavedVoiceTranscripts();msbAlert("Transcripción guardada. Se sincronizará con tus otros dispositivos cuando haya conexión.");};

async function checkMSBAI(showAlert=false){
  const endpoint=msbAIEndpoint();
  if(!endpoint){setMSBAIStatus("Falta configurar la dirección del Worker.");if(showAlert)msbAlert("Primero debemos publicar el Worker de Cloudflare y colocar aquí su dirección.");return false;}
  try{
    const token=await msbAuthToken();
    const r=await fetch(endpoint+"/health",{headers:{Authorization:"Bearer "+token}});
    const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"El servicio no respondió correctamente.");
    // /health devuelve deliberadamente solo estado mínimo; no expone nombres ni configuración de proveedores.
    setMSBAIStatus("Worker en línea · IA se valida al analizar",true);
    if(showAlert)msbAlert("El servicio de MSB responde correctamente. La configuración del proveedor de IA se comprobará al realizar un análisis.");
    return true;
  }catch(e){setMSBAIStatus(e.message);if(showAlert)msbAlert("No se pudo conectar MSB Intelligence: "+e.message);return false;}
}
// La dirección del Worker es configuración interna; no depende de controles visibles al usuario.
// Las herramientas de diagnóstico administrativas se omiten en la interfaz pública.
// El endpoint del Worker es fijo (MSB7_AI_ENDPOINT); ya no se acepta desde localStorage.
const msbTestAIButton = $("testAI");
if (msbTestAIButton) msbTestAIButton.onclick = () => checkMSBAI(true);

$("chooseOcrImage").onclick=()=> $("ocrImage").click();
$("takeOcrPhoto").onclick=()=> $("ocrCamera").click();
$("ocrCamera").addEventListener("change", e=>{
  if(e.target.files?.[0]){
    const dt=new DataTransfer(); dt.items.add(e.target.files[0]); $("ocrImage").files=dt.files;
    $("ocrImage").dispatchEvent(new Event("change"));
  }
});
$("ocrImage").addEventListener("change", async (e)=>{
  const selectionGeneration=++ocrEvidenceSelectionGeneration;
  msbOcrReviewContext=null;$("ocrTaskList").replaceChildren();$("ocrReview").classList.add("hidden");
  if(ocrPreviewUrl){URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl=null;}
  ocrSelectedFile=e.target.files?.[0]||null;
  $("analyzeImage").disabled=true;
  $("ocrReview").classList.add("hidden");
  $("ocrPreview").innerHTML="";
  ocrEvidenceData=null;
  if(!ocrSelectedFile)return;
  if(!ocrSelectedFile.type.startsWith("image/")) {
    $("ocrPreview").textContent="Este lector acepta imágenes. Si tienes un PDF, toma una captura de la página que contiene la tarea.";
    $("analyzeImage").disabled=true; return;
  }
  const img=document.createElement("img");
  ocrPreviewUrl=URL.createObjectURL(ocrSelectedFile);img.src=ocrPreviewUrl;
  img.style="display:block;max-width:100%;max-height:220px;border-radius:10px;margin-top:8px";
  $("ocrPreview").append(img);
  const evidenceGeneration=msbAccountContextGeneration,evidenceOwner=cloudUser?.id||null,evidenceFile=ocrSelectedFile;
  try {
    const evidence=await makeOcrEvidence(evidenceFile);
    if(selectionGeneration!==ocrEvidenceSelectionGeneration||evidenceFile!==ocrSelectedFile||evidenceGeneration!==msbAccountContextGeneration||(cloudUser?.id||null)!==evidenceOwner)return;
    ocrEvidenceData=evidence;
    $("analyzeImage").disabled=false;
  } catch(e) {
    if(selectionGeneration===ocrEvidenceSelectionGeneration&&evidenceFile===ocrSelectedFile&&evidenceGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===evidenceOwner){$("ocrPreview").textContent=e.message+" Puedes continuar con el OCR de respaldo.";$("analyzeImage").disabled=false;}
  }
});
$("analyzeImage").addEventListener("click", async ()=>{
  if(!ocrSelectedFile)return;
  const analysisGeneration=msbAccountContextGeneration,analysisOwner=cloudUser?.id||null,analysisFile=ocrSelectedFile,analysisImage=ocrEvidenceData,analysisSelectionGeneration=ocrEvidenceSelectionGeneration;
  const sameAnalysisContext=()=>analysisGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===analysisOwner&&analysisSelectionGeneration===ocrEvidenceSelectionGeneration&&analysisFile===ocrSelectedFile;
  $("analyzeImage").disabled=true;
  $("ocrProgressWrap").classList.remove("hidden");
  $("ocrStatus").textContent="Cargando el idioma español…";
  $("ocrProgress").style.width="0%"; $("ocrPercent").textContent="0%";
  try {
    $("ocrStatus").textContent="Enviando captura a MSB Intelligence en la nube…";
    let detected=[]; let usedVision=false; let text="";
    try{
      if(!sameAnalysisContext())return;
      const ai=await callMSBCloudAI({mode:"tasks",imageData:analysisImage,instruction:"Analiza visualmente la captura completa. Extrae TODAS las actividades académicas independientes que requieran una acción. Lee la estructura y el contexto visual; ignora menús, botones, navegación y elementos decorativos. No unas actividades distintas. No inventes datos. Si una fecha, hora o materia no está claramente visible, déjala vacía y marca needs_review. Devuelve cada actividad por separado."});
      if(!sameAnalysisContext())return;
      detected=Array.isArray(ai.tasks)?ai.tasks:[]; usedVision=true;
      text=String(ai.source_text||ai.ocr_text||"");
      $("ocrStatus").textContent="La IA visual encontró "+detected.length+" posible(s) actividad(es). Revisá los resultados.";
    }catch(visionErr){
      if(/HTTP 401|HTTP 403|HTTP 429|\b401\b|\b403\b|\b429\b|cuota|límite mensual|inicia sesión|sesión cambió|Falta configurar|no autorizado|failed to fetch|fetch failed|networkerror|load failed|timeout|timed out/i.test(String(visionErr?.message||visionErr)))throw visionErr;
      if(!window.Tesseract)await loadExternalScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',()=>!!window.Tesseract);
      $("ocrStatus").textContent="La lectura visual no respondió. Activando OCR de respaldo…";
      const result=await Tesseract.recognize(analysisFile,"spa",{logger:m=>{if(m.status)$("ocrStatus").textContent=m.status==="recognizing text"?"Leyendo texto de respaldo…":m.status;}});
      if(!sameAnalysisContext())return;
      text=(result.data.text||"").trim();
      if(!text)throw new Error("No se pudo leer la imagen ni activar el respaldo OCR. "+visionErr.message);
      const ai=await callMSBCloudAI({mode:"tasks",sourceText:text,instruction:"Extrae TODAS las actividades independientes del texto OCR. Ignora navegación, botones y menús. No inventes fechas, horas ni materias. Devuelve tareas separadas y marca datos dudosos para revisión."});
      if(!sameAnalysisContext())return;
      detected=Array.isArray(ai.tasks)?ai.tasks:[];
      $("ocrStatus").textContent="Se utilizó OCR de respaldo y la IA encontró "+detected.length+" actividad(es).";
    }
    $("ocrConfidence").textContent=usedVision?"Lectura visual con IA: se analizó la imagen directamente. Revisa los campos marcados como dudosos.":"Lectura mediante OCR de respaldo y estructuración en la nube.";
    $("ocrRawText").value=text||"La IA visual interpretó la imagen directamente; no se generó una transcripción OCR independiente.";
    detected=detected.filter(t=>String(t.title||t.description||"").trim()).map(t=>({title:String(t.title||t.description||"Actividad sin título"),subject:String(t.subject||""),due_date:/^\d{4}-\d{2}-\d{2}$/.test(t.due_date||"")?t.due_date:"",task_type:msbNormalizeTaskType(t.task_type),description:String(t.description||""),due_time:/^([01]\d|2[0-3]):[0-5]\d$/.test(t.due_time||"")?t.due_time:"",needs_review:!!t.needs_review}));
    renderOcrTaskReview(detected);
    $("ocrReview").classList.remove("hidden");
    $("ocrProgress").style.width="100%"; $("ocrPercent").textContent="100%";
  } catch(err) {
    if(sameAnalysisContext()){
      msbAlert("No se pudo leer la imagen: "+(err.message||err));
      $("ocrStatus").textContent="No se pudo completar la lectura.";
    }
  } finally {
    if(sameAnalysisContext())$("analyzeImage").disabled=false;
  }
});
function escapeOcrHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let msbOcrReviewContext=null;
function renderOcrTaskReview(items){
  msbOcrReviewContext={ownerId:cloudUser?.id||null,generation:msbAccountContextGeneration};
  const host=$("ocrTaskList");
  if(!items.length){host.innerHTML='<p class="notice">No se identificaron actividades claras. Revisa el texto reconocido o intenta con una captura más nítida.</p>';return;}
  host.innerHTML='<p class="muted small">Separa cada actividad. Desmarca las que no quieras guardar.</p>'+items.map((t,i)=>`<div class="card" data-description="${escapeOcrHtml(t.description||"")}" data-needs-review="${t.needs_review?"true":"false"}" style="margin:10px 0;padding:12px"><label><input type="checkbox" class="ocr-include" data-i="${i}" checked> Incluir actividad ${i+1}</label><label>Actividad</label><input class="ocr-title" data-i="${i}" value="${escapeOcrHtml(t.title)}"><div class="grid"><div><label>Materia</label><input class="ocr-subject" data-i="${i}" value="${escapeOcrHtml(t.subject)}" placeholder="Sin identificar"></div><div><label>Fecha límite</label><input type="date" class="ocr-date" data-i="${i}" value="${escapeOcrHtml(t.due_date)}"></div></div><div class="grid"><div><label>Tipo</label><select class="ocr-type" data-i="${i}">${["Tarea","Examen","Trabajo","Lectura","Personal"].map(x=>`<option ${t.task_type===x?'selected':''}>${x}</option>`).join('')}</select></div><div><label>Hora (si aparece)</label><input class="ocr-time" data-i="${i}" type="time" value="${escapeOcrHtml(t.due_time)}"></div></div>${t.description?`<p class="muted small">${escapeOcrHtml(t.description)}</p>`:''}${t.needs_review?'<p class="notice">Revisar: hay datos incompletos o dudosos.</p>':''}</div>`).join('');
}
$("saveOcrTask").addEventListener("click", ()=>{
  if(!msbOcrReviewContext||msbOcrReviewContext.generation!==msbAccountContextGeneration||msbOcrReviewContext.ownerId!==(cloudUser?.id||null)){ $("ocrReview").classList.add("hidden");msbOcrReviewContext=null;return msbAlert("La sesión cambió mientras revisabas la captura. Vuelve a analizarla para guardar en la cuenta correcta.");}
  const cards=[...$("ocrTaskList").querySelectorAll(".card")];
  const selected=cards.filter(card=>card.querySelector(".ocr-include")?.checked);
  if(!selected.length)return msbAlert("Selecciona al menos una actividad para guardar.");
  const newTasks=[];
  selected.forEach((card,i)=>{
    const name=card.querySelector(".ocr-title")?.value.trim(); if(!name)return;
    newTasks.push({id:Date.now()+i,client_uid:crypto.randomUUID?crypto.randomUUID():("msb-"+Date.now()+"-"+i),name,subject:card.querySelector(".ocr-subject")?.value.trim()||"",date:card.querySelector(".ocr-date")?.value||"",due_time:card.querySelector(".ocr-time")?.value||"",description:card.dataset.description||"",needs_review:card.dataset.needsReview==="true",type:card.querySelector(".ocr-type")?.value||"Tarea",done:false,evidence:ocrEvidenceData,evidenceName:ocrSelectedFile?.name||"captura-analizada"});
  });
  if(!newTasks.length)return msbAlert("Añade un nombre a por lo menos una actividad.");
  const previousTasks=tasks.slice();tasks.unshift(...newTasks);if(!write("msb_tasks",tasks)){tasks=previousTasks;renderTasks();return;}renderTasks();scheduleCloudSync(100);
  $("ocrImage").value="";if(ocrPreviewUrl){URL.revokeObjectURL(ocrPreviewUrl);ocrPreviewUrl=null;} $("ocrPreview").textContent="Imagen procesada. Puedes subir otra captura.";
  $("ocrReview").classList.add("hidden"); msbOcrReviewContext=null;ocrSelectedFile=null; ocrEvidenceData=null;
  msbAlert(newTasks.length+" actividad(es) guardada(s) en tus pendientes. Se sincronizarán automáticamente cuando tengas conexión.");
});


// Lector de horarios: normaliza horas de 12 y 24 horas a HH:MM.
function scheduleTimeTo24(raw, suffix=''){
  if(!raw) return null;
  let t=raw.trim().toLowerCase().replace(/[.]/g,'').replace(/\s+/g,'');
  let ampm=(t.match(/(am|pm)$/)||[])[1] || suffix.toLowerCase().replace(/[.]/g,'');
  t=t.replace(/(am|pm)$/,'').replace(/[^\d:]/g,'');
  let h,m;
  if(t.includes(':')) [h,m]=t.split(':'); else { if(t.length<3)return null; h=t.slice(0,-2);m=t.slice(-2); }
  h=Number(h);m=Number(m||0);
  if(!Number.isFinite(h)||!Number.isFinite(m)||m>59||h>24||h<0)return null;
  if(ampm==='pm' && h<12)h+=12;
  if(ampm==='am' && h===12)h=0;
  if(h===24 && m===0)return '00:00';
  if(h>23)return null;
  return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
}
function parseScheduleText(raw){
  const dayMap=[
    ['lunes',/lunes|lun\b/i],['martes',/martes|mar\b/i],['miércoles',/miércoles|miercoles|mi[eé]r\b/i],
    ['jueves',/jueves|jue\b/i],['viernes',/viernes|vie\b/i],['sábado',/sábado|sabado|sáb\b/i],['domingo',/domingo|dom\b/i]
  ];
  const lines=raw.split(/\n+/).map(x=>x.replace(/[|¦]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
  const out=[];
  for(const line of lines){
    const day=dayMap.find(d=>d[1].test(line));
    if(!day) continue;
    // Acepta horarios compactos militares (0630, 1300, 1745) además de HH:MM y AM/PM.
    const timeRegex=/(\d{3,4}|\d{1,2}(?::\d{2})?\s*(?:a\.?\s*m\.?|p\.?\s*m\.?)?)/gi;
    const matches=[...line.matchAll(timeRegex)];
    const times=[];
    for(let j=0;j<matches.length;j++){
      const rawTime=matches[j][1];
      const suffix=(line.slice(matches[j].index+rawTime.length).match(/^\s*(a\.?\s*m\.?|p\.?\s*m\.?)/i)||[])[1]||'';
      const converted=scheduleTimeTo24(rawTime,suffix);
      if(converted && !times.includes(converted)) times.push(converted);
    }
    if(!times.length) continue;
    // Remove day and time tokens; remaining words are a best-effort subject guess.
    let subject=line.replace(day[1],' ').replace(timeRegex,' ').replace(/\b(am|pm)\b/gi,' ').replace(/[\d:]+/g,' ').replace(/\s+/g,' ').trim();
    subject=subject.replace(/^[\-–—:;,]+|[\-–—:;,]+$/g,'').trim();
    if(!subject) subject='Materia por confirmar';
    out.push({day:day[0][0].toUpperCase()+day[0].slice(1),name:subject,start:times[0],end:times[1]||'',selected:true,source:line});
  }
  return out;
}
let scheduleImageFile=null, schedulePreviewUrl=null,scheduleRowsDraft=[],msbScheduleReviewContext=null,scheduleSelectionGeneration=0;
function setScheduleImage(file){
  scheduleSelectionGeneration++;scheduleImageFile=file||null;msbScheduleReviewContext=null;scheduleRowsDraft=[];$('scheduleRows').replaceChildren();if(schedulePreviewUrl){URL.revokeObjectURL(schedulePreviewUrl);schedulePreviewUrl=null;}
  $('scheduleReview').classList.add('hidden');
  $('analyzeSchedule').disabled=!file || !file.type.startsWith('image/');
  $('schedulePreview').innerHTML='';
  if(!file)return;
  if(!file.type.startsWith('image/')){$('schedulePreview').textContent='Selecciona una imagen JPG, PNG o WebP.';return;}
  const im=document.createElement('img'); schedulePreviewUrl=URL.createObjectURL(file);im.src=schedulePreviewUrl;
  im.style='display:block;max-width:100%;max-height:230px;border-radius:10px;margin-top:8px';
  $('schedulePreview').append(im);
  const label=document.createElement('div');label.className='muted small';label.textContent=file.name;$('schedulePreview').append(label);
}
$('chooseScheduleImage').onclick=()=>$('scheduleImage').click();
$('takeSchedulePhoto').onclick=()=>$('scheduleCamera').click();
$('scheduleCamera').addEventListener('change',e=>{if(e.target.files?.[0])setScheduleImage(e.target.files[0]);});
$('scheduleImage').addEventListener('change',e=>setScheduleImage(e.target.files?.[0]));
$('analyzeSchedule').addEventListener('click',async()=>{
  if(!scheduleImageFile)return;
  const analysisGeneration=msbAccountContextGeneration,analysisOwner=cloudUser?.id||null,analysisFile=scheduleImageFile,selectionGeneration=scheduleSelectionGeneration;
  const sameScheduleContext=()=>analysisGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===analysisOwner&&selectionGeneration===scheduleSelectionGeneration&&analysisFile===scheduleImageFile;
  const button=$('analyzeSchedule');button.disabled=true;
  $('scheduleReview').classList.add('hidden');$('scheduleRows').innerHTML='';scheduleRowsDraft=[];
  $('scheduleProgress').textContent='Preparando imagen en alta resolución…';
  let visualError=null, ocrError=null, usedFallback=false;
  try{
    const imageDatas=await makeScheduleEvidence(analysisFile);
    if(!sameScheduleContext())return;
    $('scheduleProgress').textContent='Preparé una vista general y 3 ampliaciones. Enviando las tablas a MSB Intelligence…';
    try{
      const ai=await callMSBCloudAI({mode:'schedule',imageDatas,instruction:`Actúa como extractor experto de comprobantes oficiales de matrícula de la UNAH. Interpreta TODAS las horas en formato de 24 horas (militar), tanto HH:MM como compacto de 3 o 4 dígitos: 0900=09:00, 1300=13:00, 1745=17:45, 0000=00:00. Devuelve start y end normalizados como HH:MM de 24 horas; nunca conviertas 13:00 a 1:00 ni confundas códigos/secciones con horas. Si una hora no es legible, déjala vacía y marca needs_review=true. Recibirás una vista general y tres recortes ampliados de la misma imagen; son la misma página, así que evita duplicados. DEBES revisar y extraer por separado las TRES secciones si aparecen: (1) 'Modalidad Presencial', (2) 'UNAH Virtual' y (3) 'Laboratorios'. No te detengas después de la primera tabla. Cada fila de 'UNAH Virtual' debe convertirse en una sesión con modality='Virtual', aunque sus celdas de día, sección u horas digan N/A; en ese caso conserva la materia y deja día/start/end vacíos, con needs_review=true. Cada fila de 'Laboratorios' debe convertirse en sesión modality='Laboratorio', usando exclusivamente sus propias columnas HI, HF y Días; no omitas laboratorios aunque la materia también aparezca en presencial. Para presencial usa modality='Presencial'. Devuelve objetos con {day,name,start,end,modality,kind,code,section,building,room,needs_review,source_table}. La tabla virtual suele tener columnas Cod., Asignatura, UV y Modalidad; extrae todas sus asignaturas. La tabla de laboratorios suele tener Cod., Asignatura, Sección, HI, HF, Días, Edificio y Aula; extrae cada fila. Los días pueden venir concatenados como LuMaMiJuVi o abreviados Lu, Ma, Mi, Ju, Vi, Sa, Do: expande cada día y crea una sesión independiente por día. Horas como 0900, 1000, 1300 son HH:MM de 24 horas. No confundas sección con hora. Si faltan días u horas no descartes la materia: conserva la fila con datos vacíos para revisión. No inventes información. Devuelve TODAS las filas legibles de las tres secciones.`});
      if(!sameScheduleContext())return;
      scheduleRowsDraft=msbNormalizeScheduleRows(ai.classes,'IA visual de MSB Intelligence');msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration};
      if(!scheduleRowsDraft.length)throw new Error('La IA respondió, pero no pudo identificar sesiones con materia y día válidos.');
      $('scheduleProgress').textContent='Lectura visual completada. Revisa las sesiones antes de guardarlas.';
    }catch(err){
      if(!sameScheduleContext())return;
      visualError=err;
      // No ocultar errores de autenticación/configuración: OCR no los corrige.
      const msg=String(err?.message||err);
      if(/HTTP 401|HTTP 403|HTTP 429|\\b401\\b|\\b403\\b|\\b429\\b|sesión|inicia sesión|cuota|límite mensual|origen no autorizado|SUPABASE|Falta configurar|failed to fetch|fetch failed|networkerror|load failed|timeout|timed out/i.test(msg))throw new Error('La IA visual no pudo autenticarse o no está configurada: '+msg);
      if(!window.Tesseract)throw new Error('Falló la IA visual ('+msg+') y el OCR no está disponible en este navegador.');
      usedFallback=true;
      $('scheduleProgress').textContent='La IA visual falló ('+msg+'). Activando OCR de respaldo…';
      try{
        const result=await Tesseract.recognize(analysisFile,'spa',{logger:m=>{if(m.status==='recognizing text')$('scheduleProgress').textContent='OCR de respaldo: leyendo texto…';}});
        if(!sameScheduleContext())return;
        const recognized=(result.data.text||'').trim();
        if(!recognized)throw new Error('El OCR no pudo reconocer texto legible.');
        $('scheduleProgress').textContent='OCR completado. Organizando el texto reconocido con IA…';
        const ai=await callMSBCloudAI({mode:'schedule',sourceText:recognized,instruction:`Organiza el OCR de un comprobante de matrícula UNAH. Las horas pueden venir en formato militar compacto de 3 o 4 dígitos (0900, 1300, 1745, 0000) o HH:MM; normalízalas a HH:MM de 24 horas, sin convertirlas a formato AM/PM. Extrae por separado todas las filas de Modalidad Presencial, UNAH Virtual y Laboratorios. Conserva TODAS las asignaturas virtuales aunque tengan N/A en día u horas; marca needs_review=true y deja esos campos vacíos. Conserva cada laboratorio como modality='Laboratorio' y usa sus propias horas y días. Devuelve {day,name,start,end,modality,kind,code,section,needs_review,source_table}. Expande días concatenados, una sesión por día cuando sí existan días. No descartes filas por falta de hora. No inventes ni mezcles datos.`});
        if(!sameScheduleContext())return;
        scheduleRowsDraft=msbNormalizeScheduleRows(ai.classes,'OCR + IA (respaldo)');msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration};
        if(!scheduleRowsDraft.length)throw new Error('La IA no pudo estructurar las líneas reconocidas.');
      }catch(fallbackErr){ocrError=fallbackErr;throw new Error('Falló la IA visual: '+msg+'. También falló el respaldo OCR: '+(fallbackErr.message||fallbackErr));}
    }
    $('scheduleRows').innerHTML='';
    scheduleRowsDraft.forEach((r,i)=>{
      const wrap=document.createElement('div');wrap.className='card';wrap.style.margin='10px 0';
      const check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=()=>r.selected=check.checked;
      const title=document.createElement('div');title.className='row';title.append(check);
      const label=document.createElement('label');label.textContent='Guardar esta clase';title.append(label);
      const name=document.createElement('input');name.value=r.name;name.placeholder='Materia';name.oninput=()=>r.name=name.value;
      const day=document.createElement('select');const pendingDay=document.createElement('option');pendingDay.value='';pendingDay.textContent='Por confirmar';day.append(pendingDay);['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'].forEach(d=>{const o=document.createElement('option');o.textContent=d;o.value=d;day.append(o)});day.value=r.day||'';day.onchange=()=>r.day=day.value;
      const startTime=document.createElement('input');startTime.type='time';startTime.value=r.start;startTime.onchange=()=>r.start=startTime.value;
      const finish=document.createElement('input');finish.type='time';finish.value=r.end;finish.onchange=()=>r.end=finish.value;
      const type=document.createElement('select');['Por confirmar','Presencial','Virtual','Laboratorio'].forEach(v=>{const o=document.createElement('option');o.value=v;o.textContent=v;type.append(o)});type.value=r.type;type.onchange=()=>r.type=type.value;
      for(const [txt,el] of [['Materia',name],['Día',day],['Hora de inicio',startTime],['Hora de finalización',finish],['Tipo de sesión',type]]){const l=document.createElement('label');l.textContent=txt;wrap.append(l,el);}
      wrap.prepend(title);$('scheduleRows').append(wrap);
    });
    const updateScheduleSelection=()=>{const n=scheduleRowsDraft.filter(r=>r.selected).length;$('scheduleSelectionCount').textContent=n+' de '+scheduleRowsDraft.length+' seleccionadas';};
    $('scheduleSelectAll').onclick=()=>{scheduleRowsDraft.forEach(r=>r.selected=true);$('scheduleRows').querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=true);updateScheduleSelection();};
    $('scheduleSelectNone').onclick=()=>{scheduleRowsDraft.forEach(r=>r.selected=false);$('scheduleRows').querySelectorAll('input[type=checkbox]').forEach(c=>c.checked=false);updateScheduleSelection();};
    $('scheduleRows').querySelectorAll('input[type=checkbox]').forEach(c=>c.addEventListener('change',updateScheduleSelection));
    updateScheduleSelection();
    $('scheduleProgress').textContent=(usedFallback?'Se utilizó OCR de respaldo. ':'')+'Encontré '+scheduleRowsDraft.length+' sesión(es). Puedes seleccionar todas o elegir individualmente.';
    $('scheduleReview').classList.remove('hidden');
  }catch(err){if(sameScheduleContext())$('scheduleProgress').textContent='No se pudo leer el horario: '+(err.message||err);}
  finally{if(sameScheduleContext())button.disabled=false;}
});
$('saveScheduleRows').onclick=()=>{
  if(!msbScheduleReviewContext||msbScheduleReviewContext.generation!==msbAccountContextGeneration||msbScheduleReviewContext.ownerId!==(cloudUser?.id||null)){scheduleRowsDraft=[];$('scheduleReview').classList.add('hidden');msbScheduleReviewContext=null;return msbAlert('La sesión cambió. Vuelve a analizar el horario para guardarlo en la cuenta correcta.');}
  const selected=scheduleRowsDraft.filter(r=>r.selected && r.name.trim() && r.day && r.end);
  if(!selected.length)return msbAlert('Marca al menos una clase y confirma su materia, día y hora de finalización. Las filas virtuales con N/A quedan en revisión hasta completar su horario.');
  const added=selected.map(r=>({id:Date.now()+Math.random(),client_uid:msbNewUid(),name:r.name.trim(),day:r.day,end:r.end,start:r.start||'',type:r.type||'Por confirmar'}));classes.push(...added);
  if(!write('msb_classes',classes)){classes=classes.filter(item=>!added.includes(item));renderClasses();return;}renderClasses();if(cloudUser)scheduleCloudSync(250);
  $('scheduleProgress').textContent=`Se guardaron ${selected.length} clase(s) en tu agenda.`;
  $('scheduleReview').classList.add('hidden');msbScheduleReviewContext=null;
};
// Generación de temarios desde imágenes: IA visual principal.
let studySelectedFiles=[],msbStudyReviewContext=null;
$("chooseStudyImages").onclick=()=>$("studyFiles").click();
$("takeStudyPhoto").onclick=()=>$("studyCamera").click();
let studySelectionGeneration=0;
function setStudyFiles(files){
  studySelectionGeneration++;msbStudyReviewContext=null;window.msbStudySourceText="";$("studyOutlineReview").classList.add("hidden");$("studyOutlineText").value="";
  studySelectedFiles=Array.from(files||[]);$("studyFileInfo").textContent=studySelectedFiles.length+" imagen(es) seleccionada(s).";$("analyzeStudyImages").disabled=!studySelectedFiles.length;
}
$("studyCamera").addEventListener("change",e=>{if(e.target.files?.[0])setStudyFiles([e.target.files[0]]);});
$("studyFiles").addEventListener("change",e=>setStudyFiles(e.target.files||[]));
$("analyzeStudyImages").addEventListener("click",async()=>{
  if(!studySelectedFiles.length)return;
  const analysisGeneration=msbAccountContextGeneration,analysisOwner=cloudUser?.id||null,filesToAnalyze=studySelectedFiles.slice(),selectionGeneration=studySelectionGeneration;
  const sameStudyContext=()=>analysisGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===analysisOwner&&selectionGeneration===studySelectionGeneration;
  $("analyzeStudyImages").disabled=true;$("studyAIStatus").textContent="Analizando material de estudio…";
  try{
    const images=[];for(const f of filesToAnalyze){if(!f.type.startsWith("image/"))continue;const image=await makeOcrEvidence(f);if(!sameStudyContext())return;images.push(image);}
    if(!images.length)throw new Error("Selecciona imágenes JPG, PNG o WebP.");
    if(!sameStudyContext())return;
    const ai=await callMSBCloudAI({mode:"study",imageDatas:images,instruction:"Organiza un temario académico usando exclusivamente el contenido visible en las imágenes. Conserva la terminología del material. No agregues conceptos externos. Devuelve title, outline (secciones con heading e items) y source_notes para partes ilegibles. Materia indicada: "+$("subject").value+". Título indicado: "+($("topic").value.trim()||"sin título")+"."});
    if(!sameStudyContext())return;
    let lines=[];lines.push(ai.title||$("topic").value.trim()||"Temario de "+$("subject").value);
    (ai.outline||[]).forEach((section,i)=>{lines.push("\n"+(i+1)+". "+(section.heading||"Tema por revisar"));(section.items||[]).forEach((it,j)=>lines.push("   "+(i+1)+"."+(j+1)+" "+it));});
    if(ai.source_notes?.length){lines.push("\nNotas de revisión:");ai.source_notes.forEach(n=>lines.push("- "+n));}
    $("topic").value=ai.title||$("topic").value;$("studyOutlineText").value=lines.join("\n");$("studyOutlineReview").classList.remove("hidden");msbStudyReviewContext={ownerId:analysisOwner,generation:analysisGeneration};
    $("studyAIStatus").textContent="Temario preparado mediante lectura visual. Revísalo antes de guardarlo.";window.msbStudySourceText=ai.source_text||"Imágenes analizadas directamente por MSB Intelligence.";
  }catch(err){if(sameStudyContext())$("studyAIStatus").textContent="No se pudo crear el temario: "+err.message;}
  finally{if(sameStudyContext())$("analyzeStudyImages").disabled=false;}
});
$("saveAIStudyTopic").onclick=()=>{
  if(!msbStudyReviewContext||msbStudyReviewContext.generation!==msbAccountContextGeneration||msbStudyReviewContext.ownerId!==(cloudUser?.id||null)){ $("studyOutlineReview").classList.add("hidden");msbStudyReviewContext=null;return msbAlert("La sesión cambió. Vuelve a analizar el material para guardarlo en la cuenta correcta.");}
  const outline=$("studyOutlineText").value.trim();if(!outline)return msbAlert("No hay un temario para guardar.");
  const topic={id:Date.now()+Math.random(),client_uid:msbNewUid(),subject:$("subject").value,topic:$("topic").value.trim()||"Temario generado",files:studySelectedFiles.length,outline,sourceText:window.msbStudySourceText||"",progress:0};topics.unshift(topic);
  if(!write("msb_topics",topics)){topics=topics.filter(item=>item!==topic);renderTopics();return;}renderTopics();scheduleCloudSync(100);$("studyOutlineReview").classList.add("hidden");msbStudyReviewContext=null;$("studyAIStatus").textContent="Temario guardado. Se sincronizará cuando haya conexión.";
};

// Centro de exámenes: almacenamiento local inmediato y sincronización cloud por cuenta.
let quizDraftQuestions=[],msbQuizGenerationContext=null;
let quizzes=read("msb_quizzes",[]);
function renderQuizDraft(){
 const host=$("quizDraftList");host.innerHTML="";
 if(!quizDraftQuestions.length){host.textContent="Todavía no hay preguntas en el examen.";$ ("saveQuiz").disabled=true;return;}
 quizDraftQuestions.forEach((q,i)=>{const box=document.createElement("div");box.className="ocr-result";const title=document.createElement("b");title.textContent=(i+1)+". "+q.question;const meta=document.createElement("p");meta.className="muted small";meta.textContent=q.options.length+" opciones · Correcta: "+q.answer;const del=document.createElement("button");del.type="button";del.className="danger";del.textContent="Quitar";del.onclick=()=>{quizDraftQuestions.splice(i,1);renderQuizDraft();};box.append(title,meta,del);host.append(box);});
 $("saveQuiz").disabled=false;
}
function renderQuizList(){
 const host=$("quizList");host.innerHTML="";
 if(!quizzes.length){host.textContent="Todavía no has creado exámenes.";return;}
 quizzes.forEach((quiz,index)=>{const box=document.createElement("div");box.className="ocr-result";const title=document.createElement("b");title.textContent=quiz.title;const meta=document.createElement("p");meta.className="muted small";meta.textContent=(quiz.subject||"Sin materia")+" · "+quiz.questions.length+" preguntas"+(quiz.lastScore!=null?" · Último resultado: "+quiz.lastScore+"%":"");const start=document.createElement("button");start.type="button";start.textContent="Resolver examen";start.onclick=()=>startQuizAttempt(quiz.id);const remove=document.createElement("button");remove.type="button";remove.className="danger";remove.style.marginLeft="7px";remove.textContent="Eliminar";const quizOwnerId=cloudUser?.id||null,quizGeneration=msbAccountContextGeneration;remove.onclick=async()=>{if(!await msbConfirm("¿Eliminar este examen de todos tus dispositivos?"))return;if(quizGeneration!==msbAccountContextGeneration||(cloudUser?.id||null)!==quizOwnerId||!quizzes.includes(quiz))return;const previousQueue=readForUser("msb_quiz_deletions",[],quizOwnerId),q=previousQueue.slice();q.push({client_uid:quiz.client_uid||quiz.id});if(!writeForUser("msb_quiz_deletions",q,quizOwnerId))return;const remaining=quizzes.filter(item=>item!==quiz);if(!writeForUser("msb_quizzes",remaining,quizOwnerId)){writeForUser("msb_quiz_deletions",previousQueue,quizOwnerId);return;}quizzes=remaining;renderQuizList();scheduleCloudSync(100);};box.append(title,meta,start,remove);host.append(box);});
}
$("addManualQuestion").onclick=()=>{
 const question=$("manualQuestion").value.trim();const options=$("manualOptions").value.split("\n").map(x=>x.trim()).filter(Boolean);const answer=$("manualCorrect").value.trim();
 if(!question||options.length<2||!answer)return msbAlert("Completa la pregunta, al menos dos opciones y la respuesta correcta.");
 if(!options.includes(answer))return msbAlert("La respuesta correcta debe coincidir exactamente con una de las opciones.");
 quizDraftQuestions.push({question,options,answer,explanation:$("manualExplanation").value.trim()});
 $("manualQuestion").value="";$("manualOptions").value="";$("manualCorrect").value="";$("manualExplanation").value="";renderQuizDraft();
};
$("generateQuizAI").onclick=async()=>{
 const requestOwner=cloudUser?.id||null,requestGeneration=msbAccountContextGeneration;
 const sameQuizContext=()=>requestOwner===(cloudUser?.id||null)&&requestGeneration===msbAccountContextGeneration;
 msbQuizGenerationContext={ownerId:requestOwner,generation:requestGeneration};
 const status=$("quizAIStatus"),sourceMode=$("quizSource").value;let source="";
 if(sourceMode==="current") source=$("studyOutlineText").value.trim();
 else {const topic=topics.find(t=>t.outline);source=topic?.outline||"";if(topic&&!$("quizSubject").value)$("quizSubject").value=topic.subject||"";}
 if(!source)return status.textContent="Primero genera o guarda un temario con contenido para usarlo como base.";
 const generateButton=$("generateQuizAI"),progressPanel=$("quizProgressPanel"),progressBar=$("quizProgressBar");
 generateButton.disabled=true;status.textContent="Preparando preguntas a partir del material…";progressPanel.classList.remove('hidden');
 const started=Date.now();let elapsedTimer=null;let progressStep=0;
 const stages=['Solicitud enviada','Procesando el material','Generando preguntas','Esperando validación'];
 const updateProgress=()=>{if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration)return;const sec=Math.floor((Date.now()-started)/1000);$("quizElapsed").textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');progressStep=Math.min(3,Math.floor(sec/8));$("quizProgressLabel").textContent='Generación en curso';$("quizProgressStep").textContent=stages[progressStep]+' (etapa orientativa)';let history=[];try{history=JSON.parse(localStorage.getItem('msb_quiz_generation_seconds')||'[]')}catch{};const avg=history.length>=3?Math.round(history.reduce((a,b)=>a+b,0)/history.length):0;$("quizEstimate").textContent=avg?('Promedio reciente: '+avg+' s'):'Estimación disponible tras 3 generaciones';};
 updateProgress();elapsedTimer=setInterval(updateProgress,1000);
 try{
  const count=Number($("quizCount").value);const difficulty=$("quizDifficulty").value;
  const result=await callMSBCloudAI({mode:"quiz",sourceText:source,instruction:"Crea un examen académico basado EXCLUSIVAMENTE en el material fuente. No uses conocimientos externos ni inventes. Devuelve un objeto JSON con title y questions; cada pregunta debe incluir question (texto), options (array de 4 opciones), answer (texto idéntico a una opción) y explanation (explicación basada en el material). Genera exactamente "+count+" preguntas de dificultad "+difficulty+". Varía los conceptos y evita duplicados. Si el material no permite crear suficientes preguntas válidas, devuelve solo las que sí estén sustentadas y explica la limitación en source_notes."});
  if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration||msbQuizGenerationContext?.ownerId!==requestOwner)return;
  const currentSource=sourceMode==="current"?$("studyOutlineText").value.trim():(topics.find(t=>t.outline)?.outline||"");
  if(sourceMode!==$("quizSource").value||currentSource!==source){status.textContent="El material cambió durante la generación. Vuelve a generar el examen para usar la versión actual.";return;}
  const incoming=Array.isArray(result.questions)?result.questions:[];
  const valid=incoming.filter(q=>q&&typeof q.question==="string"&&Array.isArray(q.options)&&q.options.length>=2&&q.options.includes(q.answer)).map(q=>({question:q.question.trim(),options:q.options.map(String),answer:String(q.answer),explanation:String(q.explanation||"")}));
  if(!valid.length)throw new Error("La IA no devolvió preguntas con opciones y respuestas válidas. Intenta de nuevo o crea preguntas manualmente.");
  const duration=Math.max(1,Math.round((Date.now()-started)/1000));try{let history=JSON.parse(localStorage.getItem('msb_quiz_generation_seconds')||'[]');history.push(duration);localStorage.setItem('msb_quiz_generation_seconds',JSON.stringify(history.slice(-10)));}catch{};quizDraftQuestions.push(...valid);if(!$("quizTitle").value.trim())$("quizTitle").value=result.title||"Examen de estudio";status.textContent="Se prepararon "+valid.length+" preguntas. Revísalas y elimina las que no correspondan antes de guardar."+(result.source_notes?.length?" Observaciones: "+result.source_notes.join("; "):"");renderQuizDraft();
 }catch(err){if(sameQuizContext())status.textContent="No se pudo generar el examen: "+err.message;}
 finally{clearInterval(elapsedTimer);if(sameQuizContext()){generateButton.disabled=false;progressBar.parentElement.classList.add('done');$("quizProgressLabel").textContent='Proceso finalizado';$("quizProgressStep").textContent='Puedes revisar las preguntas generadas';$("quizEstimate").textContent='Completado';setTimeout(()=>{if(sameQuizContext()){progressPanel.classList.add('hidden');progressBar.parentElement.classList.remove('done')}},5500);}}
};
$("saveQuiz").onclick=()=>{
 if(!quizDraftQuestions.length)return;const title=$("quizTitle").value.trim()||"Examen sin título";
 const quizId=msbNewUid(),quiz={id:quizId,client_uid:quizId,title,subject:$("quizSubject").value.trim(),questions:quizDraftQuestions.map(q=>({...q})),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),lastScore:null};quizzes.unshift(quiz);
 if(!write("msb_quizzes",quizzes)){quizzes=quizzes.filter(item=>item!==quiz);renderQuizList();return;}scheduleCloudSync(100);quizDraftQuestions=[];$("quizTitle").value="";$("quizSubject").value="";renderQuizDraft();renderQuizList();msbAlert("Examen guardado. Se sincronizará con tus otros dispositivos cuando haya conexión.");
};
function startQuizAttempt(id){
 const quiz=quizzes.find(q=>q.id===id);if(!quiz)return;const host=$("quizList");host.innerHTML="";const heading=document.createElement("h3");heading.textContent=quiz.title;host.append(heading);const form=document.createElement("div");const selects=[];
 quiz.questions.forEach((q,i)=>{const block=document.createElement("div");block.className="ocr-result";const prompt=document.createElement("b");prompt.textContent=(i+1)+". "+q.question;const select=document.createElement("select");select.innerHTML='<option value="">Selecciona una respuesta</option>';q.options.forEach(option=>{const opt=document.createElement("option");opt.value=option;opt.textContent=option;select.append(opt);});selects.push(select);block.append(prompt,select);form.append(block);});
 const submit=document.createElement("button");submit.type="button";submit.textContent="Entregar respuestas";submit.onclick=()=>{if(selects.some(x=>!x.value))return msbAlert("Responde todas las preguntas antes de entregar.");let score=0;const feedback=document.createElement("div");quiz.questions.forEach((q,i)=>{const correct=selects[i].value===q.answer;if(correct)score++;const line=document.createElement("p");line.className="small";line.textContent=(i+1)+". "+(correct?"Correcto":"Incorrecto · Respuesta: "+q.answer)+(q.explanation?" — "+q.explanation:"");feedback.append(line);});const percent=Math.round(score/quiz.questions.length*100);const previousScore=quiz.lastScore,previousAttempt=quiz.lastAttemptAt,previousUpdated=quiz.updatedAt;quiz.lastScore=percent;quiz.lastAttemptAt=new Date().toISOString();quiz.updatedAt=quiz.lastAttemptAt;if(!write("msb_quizzes",quizzes)){quiz.lastScore=previousScore;quiz.lastAttemptAt=previousAttempt;quiz.updatedAt=previousUpdated;return;}scheduleCloudSync(100);const result=document.createElement("div");result.className="notice";result.textContent="Resultado: "+score+" de "+quiz.questions.length+" («"+percent+"%»).";host.innerHTML="";host.append(heading,result,feedback);const back=document.createElement("button");back.type="button";back.className="secondary";back.textContent="Volver a mis exámenes";back.onclick=renderQuizList;host.append(back);};
 const cancel=document.createElement("button");cancel.type="button";cancel.className="secondary";cancel.textContent="Cancelar";cancel.style.marginLeft="8px";cancel.onclick=renderQuizList;host.append(form,submit,cancel);
}
renderQuizDraft();renderQuizList();


// Captura universal: conserva originales en IndexedDB y extrae texto para clasificación.
const MSB_FILE_DB='msb_files_db_v1', MSB_FILE_STORE='documents';
let masterSelectedFiles=[], masterAnalysis=null,masterSelectionGeneration=0;
function openMSBFileDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(MSB_FILE_DB,1);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(MSB_FILE_STORE))db.createObjectStore(MSB_FILE_STORE,{keyPath:'id'});};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error('No se pudo abrir la biblioteca local.'));
 });
}
function runMSBFileTransaction(mode,operation){
 return openMSBFileDB().then(db=>new Promise((resolve,reject)=>{
  let result=null,settled=false;
  const tx=db.transaction(MSB_FILE_STORE,mode);
  const fail=error=>{if(settled)return;settled=true;db.close();reject(error||new Error('La operación de biblioteca local no pudo completarse.'));};
  tx.oncomplete=()=>{if(settled)return;settled=true;db.close();resolve(result);};
  tx.onerror=()=>fail(tx.error);
  tx.onabort=()=>fail(tx.error||new Error('La operación de biblioteca local fue cancelada.'));
  try{operation(tx.objectStore(MSB_FILE_STORE),value=>{result=value;});}
  catch(error){try{tx.abort();}catch{}fail(error);}
 }));
}
async function saveMSBOriginal(file,meta){
 await runMSBFileTransaction('readwrite',store=>store.put({id:meta.id,name:file.name,type:file.type,size:file.size,blob:file,createdAt:meta.createdAt,owner:meta.owner||null}));
 return true;
}
async function deleteMSBOriginal(id){
 await runMSBFileTransaction('readwrite',store=>store.delete(id));
 return true;
}
async function getMSBOriginal(id){
 return runMSBFileTransaction('readonly',(store,setResult)=>{
  const req=store.get(id);
  req.onsuccess=()=>setResult(req.result||null);
 });
}
function loadExternalScript(src,test){return new Promise((resolve,reject)=>{if(test())return resolve();const old=document.querySelector('script[data-msb-lib="'+src+'"]');if(old){old.addEventListener('load',resolve,{once:true});old.addEventListener('error',()=>reject(new Error('No se pudo cargar el lector de documentos.')),{once:true});return;}const sc=document.createElement('script');sc.src=src;sc.async=true;sc.dataset.msbLib=src;sc.onload=resolve;sc.onerror=()=>reject(new Error('No se pudo cargar el lector necesario. Revisa tu conexión.'));document.head.append(sc);});}
async function extractMSBFile(file){
  const MAX_FILE_BYTES=25*1024*1024,MAX_TEXT_CHARS=90000;
  if(file.size>MAX_FILE_BYTES)throw new Error('El archivo '+file.name+' supera el límite de 25 MB por archivo.');
  const ext=(file.name.split('.').pop()||'').toLowerCase();
  const result=(text,kind,extra={})=>({...extra,text:String(text||'').slice(0,MAX_TEXT_CHARS),kind,partial:!!extra.partial||String(text||'').length>MAX_TEXT_CHARS});
  if(file.type.startsWith('image/')){
   const data=await new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{try{const scale=Math.min(1,2400/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo preparar la imagen.');ctx.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.84));}catch(e){URL.revokeObjectURL(url);reject(e)}};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No se pudo leer la imagen.'))};img.src=url;
   });
   return {text:'',image:data,kind:'Imagen'};
  }
  if(['txt','md','csv','rtf'].includes(ext))return result(await file.text(),ext.toUpperCase());
  if(ext==='pdf'){
   await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',()=>!!window.pdfjsLib);window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
   const pdf=await window.pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise,out=[],missingTextPages=[],pageLimit=Math.min(pdf.numPages,35);
   for(let n=1;n<=pageLimit;n++){
    const page=await pdf.getPage(n),content=await page.getTextContent(),pageText=content.items.map(x=>x.str).join(' ').trim();
    if(pageText)out.push('\n[Página '+n+']\n'+pageText);else missingTextPages.push(n);
   }
   let ocrUsed=false,ocrFailed=false;
   if(missingTextPages.length){
    if(!window.Tesseract)await loadExternalScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',()=>!!window.Tesseract);
    const ocrPageLimit=Math.min(missingTextPages.length,5);
    for(const n of missingTextPages.slice(0,ocrPageLimit)){
     const page=await pdf.getPage(n),base=page.getViewport({scale:1.4}),scale=Math.min(1,1800/Math.max(base.width,base.height)),viewport=page.getViewport({scale:1.4*scale}),canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
     const context=canvas.getContext('2d');if(!context)throw new Error('No se pudo preparar la página escaneada para OCR.');
     try{
      await page.render({canvasContext:context,viewport}).promise;
      const recognized=await window.Tesseract.recognize(canvas,'spa'),pageText=String(recognized?.data?.text||'').trim();
      if(pageText)out.push('\n[Página '+n+' · OCR]\n'+pageText);else ocrFailed=true;
      ocrUsed=true;
     }finally{canvas.width=0;canvas.height=0;}
    }
    if(!out.length)throw new Error('El PDF parece escaneado, pero no se pudo reconocer texto. Prueba con una imagen más nítida o un PDF con texto seleccionable.');
   }
   const partial=pdf.numPages>pageLimit||missingTextPages.length>Math.min(missingTextPages.length,5)||ocrFailed;
   return result(out.join('\n'),'PDF',{pages:pdf.numPages,partial,ocr:ocrUsed});
  }
  if(ext==='docx'){
   await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js',()=>!!window.mammoth);
   const r=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});return result(r.value,'Word');
  }
  if(ext==='xlsx'||ext==='xls'||ext==='pptx'){
   await loadExternalScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',()=>!!window.JSZip);
   if(ext==='xlsx'||ext==='xls'){
    await loadExternalScript('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',()=>!!window.XLSX);
    const wb=XLSX.read(await file.arrayBuffer(),{type:'array'}),text=wb.SheetNames.map(n=>'[Hoja: '+n+']\n'+XLSX.utils.sheet_to_csv(wb.Sheets[n])).join('\n');return result(text,'Excel',{sheets:wb.SheetNames.length});
   }
   const zip=await JSZip.loadAsync(await file.arrayBuffer()),names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));let slides=[];const slideLimit=50;
   for(const name of names.slice(0,slideLimit)){const xml=new DOMParser().parseFromString(await zip.files[name].async('text'),'application/xml');if(xml.querySelector('parsererror'))throw new Error('Una diapositiva del PowerPoint está dañada.');slides.push('[Diapositiva '+name.match(/slide(\d+)/)[1]+'] '+Array.from(xml.getElementsByTagName('a:t')).map(x=>x.textContent).join(' '));}
   return result(slides.join('\n'),'PowerPoint',{slides:names.length,partial:names.length>slideLimit});
  }
  throw new Error('Formato no compatible todavía: .'+ext+'. Puedes guardar el archivo original en la biblioteca, pero no analizarlo automáticamente.');
}
function renderMSBLibrary(){const host=$('masterLibrary'),libraryOwnerId=cloudUser?.id||null,libraryGeneration=msbAccountContextGeneration;const docs=read('msb_file_library',[]);$('masterLibraryCount').textContent=docs.length+' archivos';host.innerHTML='';if(!docs.length){host.textContent='Todavía no has guardado archivos.';return;}docs.forEach(doc=>{const row=document.createElement('div');row.className='library-item';const icon=document.createElement('div');icon.textContent=doc.kind==='PDF'?'📕':doc.kind==='Imagen'?'🖼️':doc.kind==='Word'?'📝':doc.kind==='PowerPoint'?'📊':doc.kind==='Excel'?'📗':'📄';const meta=document.createElement('div');meta.className='library-meta';const name=document.createElement('b');name.textContent=doc.name;const sub=document.createElement('div');sub.className='muted small';sub.textContent=[doc.kind,Math.max(1,Math.round(doc.size/1024))+' KB',doc.destinationLabel||'Biblioteca',new Date(doc.createdAt).toLocaleDateString('es-HN')].join(' · ');meta.append(name,sub);const del=document.createElement('button');del.className='danger';del.type='button';del.textContent='Quitar';del.onclick=async()=>{
 if(!await msbConfirm('¿Quitar este archivo de todos tus dispositivos?'))return;
 if(!libraryOwnerId||libraryGeneration!==msbAccountContextGeneration||cloudUser?.id!==libraryOwnerId)return;
 const currentDocs=readForUser('msb_file_library',[],libraryOwnerId);
 if(!currentDocs.some(item=>item.id===doc.id))return;
 const previousQueue=readForUser('msb_file_deletions',[],libraryOwnerId),nextQueue=previousQueue.slice();
 nextQueue.push({client_uid:doc.client_uid||doc.id,storage_path:doc.storage_path||null,local_id:doc.id});
 if(!writeForUser('msb_file_deletions',nextQueue,libraryOwnerId))return;
 const remaining=currentDocs.filter(item=>item.id!==doc.id);
 if(!writeForUser('msb_file_library',remaining,libraryOwnerId)){writeForUser('msb_file_deletions',previousQueue,libraryOwnerId);return;}
 await deleteMSBOriginal(doc.id).catch(error=>console.warn('No se pudo quitar el original local:',error));
 if(libraryGeneration!==msbAccountContextGeneration||cloudUser?.id!==libraryOwnerId)return;
 renderMSBLibrary();scheduleCloudSync(100);
};row.append(icon,meta,del);host.append(row);});}

function msbBackupRecordKey(record) {
 if(!record||typeof record!=="object")return "";
 return String(record.client_uid||record.id||record.cloudId||record.storage_path||JSON.stringify(record));
}
function msbMergeBackupRecords(current, imported) {
 const merged=Array.isArray(current)?current.slice():[];
 const seen=new Set(merged.map(msbBackupRecordKey).filter(Boolean));
 for(const record of Array.isArray(imported)?imported:[]){
  const key=msbBackupRecordKey(record);
  if(!key||!seen.has(key)){merged.push(record);if(key)seen.add(key);}
 }
 return merged;
}
function msbValidateBackupPayload(payload,userId,allowedKeys) {
 if(!payload||typeof payload!=="object"||Array.isArray(payload))return {ok:false,error:"El archivo no contiene un respaldo válido de MSB."};
 if(payload.format!=="msb-backup"||payload.version!==1)return {ok:false,error:"La versión del respaldo no es compatible con esta versión de MSB."};
 if(!userId||payload.userId!==userId)return {ok:false,error:"Este respaldo pertenece a otra cuenta. Inicia sesión con la cuenta que lo creó."};
 if(!payload.data||typeof payload.data!=="object"||Array.isArray(payload.data))return {ok:false,error:"El respaldo está incompleto o dañado."};
 const data={};
 for(const key of allowedKeys){
  const records=payload.data[key];
  if(!Array.isArray(records))return {ok:false,error:"El respaldo no contiene una lista válida para "+key+"."};
  if(records.length>50000)return {ok:false,error:"La lista "+key+" supera el límite de registros admitido."};
  if(records.some(record=>!record||typeof record!=="object"||Array.isArray(record)))return {ok:false,error:"La lista "+key+" contiene registros dañados o incompatibles."};
  if(key==="msb_quizzes"&&records.some(quiz=>!Array.isArray(quiz.questions)||!quiz.questions.length||quiz.questions.length>1000||quiz.questions.some(question=>!question||typeof question!=="object"||Array.isArray(question)||typeof question.question!=="string"||!question.question.trim()||!Array.isArray(question.options)||question.options.length<2||question.options.length>8||question.options.some(option=>typeof option!=="string"||!option.trim())||typeof question.answer!=="string"||!question.options.includes(question.answer))))return {ok:false,error:"El respaldo contiene un examen con preguntas u opciones incompatibles."};
  data[key]=records;
 }
 return {ok:true,data};
}
function msbWriteBackupAtomically(restored,userId,allowedKeys,storage,keyForUser) {
  if(!userId)throw new Error("No hay una cuenta identificada para restaurar el respaldo.");
  if(!Array.isArray(allowedKeys)||!allowedKeys.length)throw new Error("El respaldo no contiene listas restaurables.");
  if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function"||typeof storage.removeItem!=="function")throw new Error("El almacenamiento local no está disponible.");
  const resolveKey=typeof keyForUser==="function"?keyForUser:(key,id)=>key+"::"+id;
  const writes=allowedKeys.map(key=>{
    if(!Array.isArray(restored?.[key]))throw new Error("La lista "+key+" no es válida para restauración.");
    const storageKey=resolveKey(key,userId);
    return {storageKey,value:JSON.stringify(restored[key]),previous:storage.getItem(storageKey)};
  });
  const committed=[];
  try{
    for(const entry of writes){
      storage.setItem(entry.storageKey,entry.value);
      committed.push(entry);
      if(storage.getItem(entry.storageKey)!==entry.value)throw new Error("La escritura local no pudo verificarse.");
    }
  }catch(error){
    let rollbackFailed=false;
    for(let i=committed.length-1;i>=0;i--){
      const entry=committed[i];
      try{
        if(entry.previous===null)storage.removeItem(entry.storageKey);
        else storage.setItem(entry.storageKey,entry.previous);
        if(storage.getItem(entry.storageKey)!==entry.previous)rollbackFailed=true;
      }catch{rollbackFailed=true;}
    }
    if(rollbackFailed)throw new Error("La restauración se interrumpió y el navegador no pudo verificar la reversión completa. Revisa los datos locales antes de volver a intentarlo.");
    throw new Error("La restauración se canceló porque el navegador no pudo guardar todos los datos. Los cambios aplicados se revirtieron y no se confirmó la restauración.");
  }
  return true;
}
function msbBackupPendingOriginalCount(fileDocs) { return (Array.isArray(fileDocs)?fileDocs:[]).filter(doc=>!doc?.storage_path).length; }
function msbBackupStatus(message,isError=false) {
 const el=$("msbBackupStatus");
 if(el){el.textContent=message;el.style.color=isError?"#b42318":"";}
}
$("msbExportBackup")?.addEventListener("click",()=>{
 const userId=cloudUser?.id||null;
 if(!userId)return msbBackupStatus("Inicia sesión para crear un respaldo privado.",true);
 try{
  const data={};
  for(const key of accountScopedKeys)data[key]=readForUser(key,[],userId);
  const payload={format:"msb-backup",version:1,appVersion:"7.3.7",userId,exportedAt:new Date().toISOString(),data};
  const blob=new Blob([JSON.stringify(payload)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob),anchor=document.createElement("a");
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  anchor.href=url;anchor.download="msb-respaldo-"+stamp+".json";
  document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  const count=Object.values(data).reduce((sum,items)=>sum+items.length,0);
  const pendingOriginals=msbBackupPendingOriginalCount(data.msb_file_library);
  const fileWarning=pendingOriginals
   ? " Atención: "+pendingOriginals+" archivo(s) original(es) aún no tienen una copia registrada en la nube. Conecta MSB y espera la sincronización; conserva este dispositivo hasta entonces."
   : " Los originales de Biblioteca tienen una ruta privada registrada en la nube. La integridad se comprobará al recuperarlos mediante sincronización.";
  msbBackupStatus("Respaldo descargado. Incluye "+count+" registros de tu cuenta. Guarda una copia fuera de este dispositivo."+fileWarning);
 }catch(error){msbBackupStatus("No se pudo crear el respaldo: "+(error?.message||error),true);}
});
$("msbImportBackup")?.addEventListener("click",()=>{
 if(!cloudUser?.id)return msbBackupStatus("Inicia sesión en la cuenta propietaria del respaldo.",true);
 $("msbBackupFile")?.click();
});
$("msbBackupFile")?.addEventListener("change",async event=>{
 const file=event.target.files?.[0],userId=cloudUser?.id||null,contextGeneration=msbAccountContextGeneration;
 const sameAccount=()=>cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration;
 if(!file)return;
 try{
  if(!userId)throw new Error("Inicia sesión antes de restaurar un respaldo.");
  if(file.size>200*1024*1024)throw new Error("El respaldo supera el límite de 200 MB.");
  const raw=await file.text();
  if(!sameAccount())return;
  const parsed=JSON.parse(raw);
  const validation=msbValidateBackupPayload(parsed,userId,[...accountScopedKeys]);
  if(!validation.ok)throw new Error(validation.error);
  const recordCount=Object.values(validation.data).reduce((sum,items)=>sum+items.length,0);
  const accepted=await msbConfirm("Se añadirán hasta "+recordCount+" registros que falten en esta cuenta. Los registros actuales no se sobrescribirán ni se eliminarán. ¿Continuar?");
  if(!accepted)return;
  if(!sameAccount())throw new Error("La sesión cambió. Inicia sesión nuevamente y repite la restauración.");
  const restored={};let addedCount=0;
  for(const key of accountScopedKeys){
   const current=readForUser(key,[],userId);
   restored[key]=msbMergeBackupRecords(current,validation.data[key]);
   addedCount+=restored[key].length-current.length;
  }
  if(!sameAccount())throw new Error("La sesión cambió. Inicia sesión nuevamente y repite la restauración.");
  msbWriteBackupAtomically(restored,userId,[...accountScopedKeys],localStorage,localStorageKeyForUser);
  if(!sameAccount())return;
  tasks=restored.msb_tasks;classes=restored.msb_classes;topics=restored.msb_topics;quizzes=restored.msb_quizzes;
  renderTasks();renderClasses();renderTopics();renderQuizList();renderMSBLibrary();
  if(typeof renderSavedVoiceTranscripts==="function")renderSavedVoiceTranscripts();
  renderVoiceRail();
  scheduleCloudSync(250);
  const pendingOriginals=msbBackupPendingOriginalCount(restored.msb_file_library);
  const originalWarning=pendingOriginals
   ?" Atención: "+pendingOriginals+" original(es) no tienen una copia registrada en la nube. El JSON no contiene los archivos binarios; conserva el dispositivo original y no lo desinstales hasta sincronizar esos archivos."
   :" Los originales tienen rutas privadas registradas; MSB comprobará su recuperación al sincronizar.";
  msbBackupStatus("Restauración combinada: "+addedCount+" registros nuevos añadidos. Los datos existentes se conservaron y MSB iniciará la sincronización."+originalWarning);
 }catch(error){if(sameAccount())msbBackupStatus("No se pudo restaurar el respaldo: "+(error?.message||error),true);}
 finally{event.target.value="";}
});
$("msbProtectStorage")?.addEventListener("click",async()=>{
 const button=$("msbProtectStorage");button.disabled=true;
 try{
  if(!navigator.storage){msbBackupStatus("Este navegador no permite consultar la protección del almacenamiento local.",true);return;}
  let persisted=false;
  if(typeof navigator.storage.persisted==="function")persisted=await navigator.storage.persisted();
  if(!persisted&&typeof navigator.storage.persist==="function")persisted=await navigator.storage.persist();
  const estimate=typeof navigator.storage.estimate==="function"?await navigator.storage.estimate():null;
  const used=Number.isFinite(estimate?.usage)?(estimate.usage/1024/1024).toFixed(1)+" MB":"no disponible";
  const quota=Number.isFinite(estimate?.quota)?(estimate.quota/1024/1024).toFixed(1)+" MB":"no disponible";
  msbBackupStatus((persisted?"El navegador concedió almacenamiento persistente.":"El navegador no concedió almacenamiento persistente.")+" Uso estimado: "+used+" · Límite estimado: "+quota+". Mantén también una copia descargada de tus datos.");
 }catch(error){msbBackupStatus("No se pudo consultar o solicitar protección del almacenamiento: "+(error?.message||error),true);}
 finally{button.disabled=false;}
});
function msbMergeSelectedFiles(incoming){
 const add=Array.from(incoming||[]);if(!add.length)return;
 masterSelectionGeneration++;masterAnalysis=null;$('masterReview').classList.add('hidden');$('saveMasterContent').disabled=true;
 const key=f=>[f.name,f.size,f.lastModified].join('|');const map=new Map(masterSelectedFiles.map(f=>[key(f),f]));add.forEach(f=>map.set(key(f),f));masterSelectedFiles=Array.from(map.values());
 $('masterFileInfo').textContent=masterSelectedFiles.length?masterSelectedFiles.length+' archivo(s): '+masterSelectedFiles.map(f=>f.name).join(' · '):'Aún no has seleccionado archivos.';
 $('analyzeMasterFiles').disabled=!masterSelectedFiles.length;$('saveOriginalFiles').disabled=!masterSelectedFiles.length;
}
$('masterFiles').addEventListener('change',e=>{
 const chosen=Array.from(e.target.files||[]);
 if(chosen.length){msbMergeSelectedFiles(chosen);$('msbCaptureSheet')?.classList.remove('open');if(!document.getElementById('capture').classList.contains('active'))showTab('capture');}
 e.target.value='';
});
$('selectMasterFiles')?.addEventListener('click',e=>{e.stopPropagation();$('masterFiles').click()});
const dropZone=$('msbDropZone');
if(dropZone){
 dropZone.addEventListener('click',e=>{if(e.target.closest('button'))return;$('masterFiles').click()});
 dropZone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('masterFiles').click()}});
 ['dragenter','dragover'].forEach(type=>dropZone.addEventListener(type,e=>{e.preventDefault();e.stopPropagation();dropZone.classList.add('dragover')}));
 ['dragleave','drop'].forEach(type=>dropZone.addEventListener(type,e=>{e.preventDefault();e.stopPropagation();dropZone.classList.remove('dragover')}));
 dropZone.addEventListener('drop',e=>{const files=Array.from(e.dataTransfer?.files||[]);if(files.length){e.preventDefault();msbMergeSelectedFiles(files);$('masterStatus').textContent=files.length+' archivo(s) agregado(s). Puedes añadir más o analizarlos.';}});
}
// Evita que el navegador abra o descargue el archivo al soltarlo fuera del recuadro.
// Si se suelta en cualquier parte de la página, MSB lo incorpora a la cola de captura.
document.addEventListener('dragover',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();if(dropZone)dropZone.classList.add('dragover');}});
document.addEventListener('dragleave',e=>{if(e.target===document.documentElement||e.target===document.body)dropZone?.classList.remove('dragover');});
document.addEventListener('drop',e=>{
 const files=Array.from(e.dataTransfer?.files||[]);
 if(!files.length)return;
 e.preventDefault();e.stopPropagation();dropZone?.classList.remove('dragover');
 msbMergeSelectedFiles(files);
 $('masterStatus').textContent=files.length+' archivo(s) agregado(s). Ya puedes analizarlos o guardarlos.';
 if(!document.getElementById('capture').classList.contains('active'))showTab('capture');
});
function msbSetQuickFiles(files){msbMergeSelectedFiles(files);$('msbCaptureSheet').classList.remove('open');if(masterSelectedFiles.length)showTab('capture');}
$('msbCaptureFab').addEventListener('click',()=>{showTab('capture');$('msbCaptureSheet').classList.add('open');});
$('msbCaptureClose').addEventListener('click',()=>$('msbCaptureSheet').classList.remove('open'));
$('msbCaptureSheet').addEventListener('click',e=>{if(e.target.id==='msbCaptureSheet')$('msbCaptureSheet').classList.remove('open');});
$('msbCaptureFiles').addEventListener('click',()=>{const picker=$('masterFiles');if(picker)picker.click();});


$('analyzeMasterFiles').onclick=async()=>{
 const analysisGeneration=msbAccountContextGeneration,analysisOwner=cloudUser?.id||null,filesToAnalyze=masterSelectedFiles.slice(),selectionGeneration=masterSelectionGeneration;
 const sameCaptureContext=()=>analysisGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===analysisOwner&&selectionGeneration===masterSelectionGeneration;
 const btn=$('analyzeMasterFiles');btn.disabled=true;showTab('capture');$('masterStatus').textContent='Leyendo archivos y preparando el análisis…';let textParts=[],images=[],fileMeta=[];
 try{
  for(const file of filesToAnalyze){const extracted=await extractMSBFile(file);if(!sameCaptureContext())return;const partialNotice=extracted.partial?'\n[AVISO: el archivo es más extenso de lo que se procesó; la lectura quedó parcial. No infieras el contenido omitido.]':'',ocrNotice=extracted.ocr?'\n[AVISO: se aplicó OCR de respaldo a páginas escaneadas; revisa nombres, fechas y horas antes de guardar.]':'';textParts.push('\n### ARCHIVO: '+file.name+' ('+extracted.kind+')\n'+(extracted.text||'[Imagen adjunta para análisis visual]')+partialNotice+ocrNotice);if(extracted.image)images.push(extracted.image);fileMeta.push({file,extracted,id:(crypto.randomUUID?crypto.randomUUID():'msbfile-'+Date.now()+'-'+Math.random())});}
  if(images.length>10)throw new Error('Selecciona hasta 10 imágenes por análisis. Puedes dividir el material en varios análisis.');
  const fullSource=textParts.join('\n');const source=fullSource.length>88000?fullSource.slice(0,88000)+'\n[AVISO: el texto superó el límite de contexto de MSB y se procesó parcialmente.]':fullSource;if(!source.trim()&&!images.length)throw new Error('No se pudo extraer contenido de los archivos.');
  $('masterStatus').textContent='MSB Intelligence está clasificando '+fileMeta.length+' archivo(s)…';
  if(!sameCaptureContext())return;
  const result=await callMSBCloudAI({mode:'capture',sourceText:source,imageDatas:images,instruction:'Eres el clasificador académico de Mi Segundo Cerebro. Analiza visualmente cada imagen buscando también horarios, calendarios y comprobantes de matrícula. Reconoce horarios de 12 horas y formato militar de 24 horas, incluido formato compacto 0000–2359 (ej.: 0630=06:30, 1300=13:00, 1745=17:45). Normaliza start/end a HH:MM de 24 horas. No inventes horas; si no se distinguen, déjalas vacías y explica la duda en summary. Devuelve JSON con: title, subject, destination (uno de tasks, study, agenda, library), summary, extracted_text (resumen fiel del contenido), tasks (array de {title,subject,due_date,task_type,description}), schedule (array de {name,day,start,end,modality}), study_outline (array de {heading,items}). Puedes sugerir más de un destino si el documento contiene varias clases de información, pero el destino principal debe ser uno. No inventes fechas, horarios, materias ni actividades. Si no hay evidencia clara, usa library. Para imágenes, lee el contenido visual. Para documentos, utiliza el texto extraído. Si hay páginas no legibles o contenido truncado, indícalo en summary. Material fuente:\n'+source});
  if(!sameCaptureContext())return;
  masterAnalysis={result,source,fileMeta};$('masterSummary').textContent=result.summary||'Clasificación preparada. Revisa el destino y el contenido antes de guardar.';$('masterDestination').value=['tasks','study','agenda','library'].includes(result.destination)?result.destination:'library';$('masterTitle').value=result.title||fileMeta[0].file.name;$('masterSubject').value=result.subject||'';$('masterExtract').value=result.extracted_text||source;$('masterRouteHint').textContent='Destino sugerido por MSB: '+$('masterDestination').selectedOptions[0].text+'. '+(result.tasks?.length||0)+' tarea(s) y '+(result.schedule?.length||0)+' sesión(es) detectada(s).';$('masterReview').classList.remove('hidden');$('masterStatus').textContent='Análisis terminado. Revisa la propuesta antes de guardar.';
 }catch(err){if(sameCaptureContext())$('masterStatus').textContent='No se pudo analizar: '+err.message+'. Puedes volver a intentarlo o guardar los originales en la Biblioteca.';}
 finally{if(sameCaptureContext())btn.disabled=false;}
};

$('saveOriginalFiles').onclick=async()=>{
  const filesToSave=masterSelectedFiles.slice(),ownerId=cloudUser?.id||null,contextGeneration=msbAccountContextGeneration,selectionGeneration=masterSelectionGeneration;
  const sameAccount=()=>contextGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===ownerId&&selectionGeneration===masterSelectionGeneration;
  if(!filesToSave.length)return;
  const btn=$('saveOriginalFiles');btn.disabled=true;let saved=0;const newDocs=[];
  const savedOriginalIds=[];let libraryIndexSaved=false;
  const cleanupOrphans=async()=>{await Promise.all(savedOriginalIds.map(id=>deleteMSBOriginal(id).catch(error=>console.warn('No se pudo limpiar un original sin índice:',error))));};
  try{
   for(const file of filesToSave){
    const id=crypto.randomUUID?crypto.randomUUID():'msbfile-'+Date.now()+'-'+Math.random();
    await saveMSBOriginal(file,{id,createdAt:new Date().toISOString(),owner:ownerId});
    savedOriginalIds.push(id);
    if(!sameAccount()){await cleanupOrphans();return;}
    newDocs.unshift({id,client_uid:id,name:file.name,type:file.type,size:file.size,kind:file.type.startsWith('image/')?'Imagen':(file.name.split('.').pop()||'Archivo').toUpperCase(),destination:'library',destinationLabel:'Biblioteca',createdAt:new Date().toISOString(),owner:ownerId});
    saved++;
   }
   if(!sameAccount()){await cleanupOrphans();return;}
   const latestDocs=readForUser('msb_file_library',[],ownerId),newIds=new Set(newDocs.flatMap(item=>[String(item.id),String(item.client_uid||item.id)]));
   const mergedDocs=[...newDocs,...latestDocs.filter(item=>!newIds.has(String(item.id))&&!newIds.has(String(item.client_uid||item.id)))];
   if(!writeForUser('msb_file_library',mergedDocs,ownerId))throw new Error('No se pudo guardar el índice local de la Biblioteca.');
   libraryIndexSaved=true;
   if(!sameAccount())return;
   renderMSBLibrary();
   $('masterStatus').textContent='Se guardaron '+saved+' archivo(s) originales en la Biblioteca de este dispositivo.';
   $('masterFileInfo').textContent='Originales guardados. Puedes analizarlos cuando quieras.';
   $('masterFiles').value='';masterSelectedFiles=[];$('analyzeMasterFiles').disabled=true;
  }catch(e){
   if(!libraryIndexSaved)await cleanupOrphans();
   if(sameAccount())$('masterStatus').textContent='No se pudieron guardar todos los archivos: '+e.message+(libraryIndexSaved?' Los archivos registrados siguen en Biblioteca.':' Se limpiaron los originales que no alcanzaron a registrarse.');
  }finally{if(sameAccount())btn.disabled=false;}
};
$('masterDestination').onchange=()=>{const d=$('masterDestination').value;$('masterRouteHint').textContent=({library:'Se conservarán los archivos originales en la Biblioteca.',tasks:'Se crearán pendientes a partir de las actividades que la IA haya identificado.',study:'Se guardará el contenido como material de estudio de la materia indicada.',agenda:'Se guardarán las sesiones de horario que la IA haya identificado; revisa días y horas.'})[d];};
$('cancelMasterReview').onclick=()=>{$('masterReview').classList.add('hidden');masterAnalysis=null;$('saveMasterContent').disabled=false;};
$('saveMasterContent').onclick=async()=>{
  if(!masterAnalysis)return;
  const saveButton=$('saveMasterContent');if(saveButton.disabled)return;saveButton.disabled=true;
  const saveGeneration=msbAccountContextGeneration,saveOwner=cloudUser?.id||null,analysisSnapshot=masterAnalysis;
  const sameSaveContext=()=>saveGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===saveOwner&&masterAnalysis===analysisSnapshot;
  const {result,fileMeta}=analysisSnapshot,destination=$('masterDestination').value,title=$('masterTitle').value.trim()||'Material académico',subject=$('masterSubject').value.trim();
  let saved=0;const newDocs=[];
  const savedOriginalIds=[];let libraryIndexSaved=false;
  const cleanupOrphans=async()=>{await Promise.all(savedOriginalIds.map(id=>deleteMSBOriginal(id).catch(error=>console.warn('No se pudo limpiar un original sin índice:',error))));};
  try{
   for(const item of fileMeta){
    await saveMSBOriginal(item.file,{id:item.id,createdAt:new Date().toISOString(),owner:saveOwner});
    savedOriginalIds.push(item.id);
    if(!sameSaveContext()){await cleanupOrphans();return;}
    newDocs.unshift({id:item.id,client_uid:item.id,name:item.file.name,type:item.file.type,size:item.file.size,kind:item.extracted.kind,destination,destinationLabel:({library:'Biblioteca',tasks:'Pendientes',study:'Estudio',agenda:'Agenda'})[destination],createdAt:new Date().toISOString(),subject,title,owner:saveOwner});saved++;
   }
   if(!sameSaveContext()){await cleanupOrphans();return;}
   const latestDocs=readForUser('msb_file_library',[],saveOwner),newIds=new Set(newDocs.flatMap(item=>[String(item.id),String(item.client_uid||item.id)]));
   const mergedDocs=[...newDocs,...latestDocs.filter(item=>!newIds.has(String(item.id))&&!newIds.has(String(item.client_uid||item.id)))];
   if(!writeForUser('msb_file_library',mergedDocs,saveOwner))throw new Error('No se pudo guardar el índice local de la Biblioteca.');
   libraryIndexSaved=true;
   if(!sameSaveContext())return;
   const content=$('masterExtract').value.trim();
   if(destination==='tasks'){
    const found=Array.isArray(result.tasks)?result.tasks:[];
    if(found.length){
     const previousTasks=tasks.slice();
     found.forEach(t=>tasks.unshift({id:Date.now()+Math.random(),client_uid:crypto.randomUUID?crypto.randomUUID():'msb-'+Date.now()+'-'+Math.random(),name:String(t.title||t.name||title),subject:String(t.subject||subject),date:/^\d{4}-\d{2}-\d{2}$/.test(t.due_date||'')?t.due_date:'',due_time:/^([01]\d|2[0-3]):[0-5]\d$/.test(t.due_time||'')?t.due_time:'',type:msbNormalizeTaskType(t.task_type),done:false,description:String(t.description||'')}));
     if(!write('msb_tasks',tasks)){tasks=previousTasks;throw new Error('No se pudieron guardar las tareas detectadas. Los originales siguen en Biblioteca.');}
     renderTasks();scheduleCloudSync(100);
    }else{
     const fallbackTopic={id:Date.now()+Math.random(),client_uid:msbNewUid(),subject,topic:title,files:fileMeta.length,outline:content,sourceText:content,progress:0};topics.unshift(fallbackTopic);
     if(!write('msb_topics',topics)){topics=topics.filter(item=>item!==fallbackTopic);throw new Error('No se pudo guardar el material de estudio. Los originales siguen en Biblioteca.');}
     renderTopics();msbAlert('No se detectaron tareas concretas. El contenido quedó guardado como material en Biblioteca; no se inventaron pendientes.');
    }
   }else if(destination==='study'){
    const outline=Array.isArray(result.study_outline)?result.study_outline.map(x=>'## '+(x.heading||'Tema')+'\n'+(x.items||[]).map(y=>'• '+y).join('\n')).join('\n\n'):'';
    const newTopic={id:Date.now()+Math.random(),client_uid:msbNewUid(),subject,topic:title,files:fileMeta.length,outline:content||outline,sourceText:content,progress:0};topics.unshift(newTopic);
    if(!write('msb_topics',topics)){topics=topics.filter(item=>item!==newTopic);throw new Error('No se pudo guardar el temario. Los originales siguen en Biblioteca.');}
    renderTopics();showTab('study');
   }else if(destination==='agenda'){
    const rows=Array.isArray(result.schedule)?result.schedule:[];
    if(rows.length){
     const previousClasses=classes.slice(),newClasses=[];
     rows.forEach(c=>{const days=msbNormalizeScheduleDays(c.day||'');(days.length?days:['']).forEach(day=>newClasses.push({id:Date.now()+Math.random(),client_uid:crypto.randomUUID?crypto.randomUUID():'msbclass-'+Date.now(),name:String(c.name||title),day,start:msbNormalizeScheduleTime(c.start||''),end:msbNormalizeScheduleTime(c.end||''),type:c.modality||'Por confirmar'}));});
     classes.push(...newClasses);
     if(!write('msb_classes',classes)){classes=previousClasses;throw new Error('No se pudieron guardar los horarios detectados. Los originales siguen en Biblioteca.');}
     renderClasses();scheduleCloudSync(100);showTab('agenda');
    }else{msbAlert('No se detectaron sesiones de horario con datos suficientes. El archivo quedó conservado en Biblioteca para revisión.');showTab('agenda');}
   }
   if(!sameSaveContext())return;
   renderMSBLibrary();$('masterReview').classList.add('hidden');$('masterStatus').textContent='Se guardaron '+saved+' archivo(s). '+(cloudUser?'Se solicitará sincronización de los registros compatibles.':'Los originales permanecen en este dispositivo.');$('masterFiles').value='';$('masterFileInfo').textContent='Archivos guardados correctamente.';masterSelectedFiles=[];masterAnalysis=null;
  }catch(err){if(sameSaveContext())$('masterStatus').textContent='No se pudieron guardar todos los archivos: '+err.message+(libraryIndexSaved?' Los originales quedaron conservados en Biblioteca.':' Se limpiaron los originales que no alcanzaron a registrarse.');}
  finally{if(saveGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===saveOwner)saveButton.disabled=false;}
};

renderMSBLibrary();

renderTasks();renderClasses();renderTopics();showTimer();calendarRender();
(async()=>{ await cloudRefreshSession(); await msb7RecordSession(); await msb7CheckAdmin(); if(cloudUser){ setupTaskRealtime(); await cloudSyncAll().catch(e=>console.warn("No se pudo completar la sincronización inicial:",e)); checkMSBAI(false); } })();
