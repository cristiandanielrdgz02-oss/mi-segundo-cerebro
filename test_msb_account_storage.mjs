import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const app = fs.readFileSync(new URL("./js/msb-app.js", import.meta.url), "utf8");
const start = app.indexOf("const accountScopedKeys = new Set(");
const endMarker = "const readDeletionQueue";
const end = app.indexOf(endMarker, start);
assert.ok(start >= 0 && end > start, "Deben existir los helpers de almacenamiento aislado por cuenta");
const helpers = app.slice(start, end);
const wrapperStart = app.indexOf("const localStorageKey = (key) =>");
const wrapperEnd = app.indexOf("// No cargar datos académicos globales antes de identificar la cuenta.", wrapperStart);
assert.ok(wrapperStart >= 0 && wrapperEnd > wrapperStart, "Los accesores generales deben delegar en el almacenamiento aislado");
const wrappers = app.slice(wrapperStart, wrapperEnd);

function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    snapshot() { return Object.fromEntries(values); }
  };
}

const storage = makeStorage();
const storageWarnings = [];
const api = vm.runInNewContext(`(() => {
  const localStorage = storage;
  ${helpers}
  let cloudUser = { id: "user-A" };
  ${wrappers}
  return { accountScopedKeys, localStorageKeyForUser, readForUser, writeForUser, read, write, setUser(userId) { cloudUser = userId ? { id: userId } : null; } };
})()`, { storage, cloudStatus: value => storageWarnings.push(value), cloudMessage: value => storageWarnings.push(value), console });

assert.equal(api.localStorageKeyForUser("msb_tasks", "user-A"), "msb_tasks::user-A");
assert.equal(api.localStorageKeyForUser("msb_tasks", "user-B"), "msb_tasks::user-B");

assert.equal(api.localStorageKeyForUser("msb_theme", "user-A"), "msb_theme", "Las preferencias globales no deben cambiar de clave");
for (const key of api.accountScopedKeys) {
  assert.equal(api.localStorageKeyForUser(key, "user-A"), key + "::user-A", key + " debe aislarse por usuario");
  assert.equal(api.localStorageKeyForUser(key, "user-B"), key + "::user-B", key + " debe separar cuentas distintas");
}

api.write("msb_tasks", [{ client_uid: "task-A", title: "Cuenta A" }]);
api.setUser("user-B");
api.write("msb_tasks", [{ client_uid: "task-B", title: "Cuenta B" }]);
assert.equal(api.read("msb_tasks", [])[0].client_uid, "task-B");
api.setUser("user-A");
assert.equal(api.read("msb_tasks", [])[0].client_uid, "task-A");
api.setUser("user-B");
assert.equal(api.read("msb_tasks", [])[0].client_uid, "task-B");
api.setUser(null);
assert.deepEqual(Array.from(api.read("msb_tasks", [])), [], "Una sesión cerrada no debe leer tareas privadas");
api.write("msb_tasks", [{ client_uid: "anonymous" }]);
api.setUser("user-A");
assert.deepEqual(Array.from(api.read("msb_tasks", []), x => x.client_uid), ["task-A"], "Una escritura sin sesión no debe contaminar la cuenta A");
api.setUser("user-B");
assert.deepEqual(Array.from(api.read("msb_tasks", []), x => x.client_uid), ["task-B"], "Una escritura sin sesión no debe contaminar la cuenta B");

{
  const failingStorage = { getItem() { return null; }, setItem() { throw new Error("QuotaExceededError"); } };
  const failingApi = vm.runInNewContext(`(() => {
    const localStorage = failingStorage;
    ${helpers}
    return { writeForUser, get writeFailed() { return msbLocalStorageWriteFailed; } };
  })()`, { failingStorage, cloudStatus: value => storageWarnings.push(value), cloudMessage: value => storageWarnings.push(value), console });
  const result = failingApi.writeForUser("msb_tasks", [{ client_uid: "task-no-save" }], "user-A");
  assert.equal(result, false, "Debe informar que el guardado local falló");
  assert.equal(failingApi.writeFailed, true, "Debe conservar el aviso de fallo durante la sesión");
  assert.ok(storageWarnings.includes("Error de guardado local"), "Debe mostrar el estado de error de almacenamiento");
  assert.ok(storageWarnings.some(value => String(value).includes("No se pudo guardar un cambio")), "Debe explicar al usuario que el cambio no quedó guardado");
}

{
  const values = new Map();
  let failNextWrite = true;
  const recoveringStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (failNextWrite) {
        failNextWrite = false;
        throw new Error("QuotaExceededError");
      }
      values.set(key, String(value));
    }
  };
  const recoveringApi = vm.runInNewContext(`(() => {
    const localStorage = recoveringStorage;
    ${helpers}
    return { writeForUser, get writeFailed() { return msbLocalStorageWriteFailed; } };
  })()`, { recoveringStorage, cloudStatus: value => storageWarnings.push(value), cloudMessage: value => storageWarnings.push(value), console });
  assert.equal(recoveringApi.writeForUser("msb_tasks", [{ client_uid: "task-retry" }], "user-A"), false);
  assert.equal(recoveringApi.writeFailed, true, "Un fallo temporal debe quedar señalado");
  assert.equal(recoveringApi.writeForUser("msb_tasks", [{ client_uid: "task-retry" }], "user-A"), true);
  assert.equal(recoveringApi.writeFailed, false, "Un guardado posterior exitoso debe limpiar el error de esa clave");
}

const snapshot = storage.snapshot();
assert.ok(snapshot["msb_tasks::user-A"]);
assert.ok(snapshot["msb_tasks::user-B"]);
assert.equal(snapshot.msb_tasks, undefined, "No debe existir una lista compartida de tareas para cuentas autenticadas");

const refresh = app.slice(app.indexOf("async function cloudRefreshSession()"), app.indexOf("// SINCRONIZACIÓN SEGURA POR CUENTA."));
assert.ok(refresh.includes("msbAccountContextGeneration++"), "Cada cambio de cuenta debe invalidar operaciones asíncronas previas");
assert.ok(refresh.includes("msbClearAccountTransientState()"), "El cambio de cuenta debe limpiar estado transitorio visible");
assert.ok(refresh.includes("tasks = [];"), "Al cerrar sesión, la lista privada en memoria debe vaciarse");
assert.ok(refresh.includes("clearTimeout(cloudSyncTimer)"), "El cambio de usuario debe cancelar la sincronización programada");


for (const [name, endMarker] of [
  ["cloudUploadTasks", "async function cloudDownloadTasks"],
  ["cloudDownloadTasks", "async function cloudSyncExtendedData"],
  ["cloudSyncAcademicData", "async function cloudUploadTaskEvidence"],
  ["cloudSyncExtendedData", "async function cloudSyncAll"],
  ["cloudSyncAll", "function scheduleCloudSync"],
  ["cloudRestoreTaskEvidence", "async function cloudUploadTasks"],
  ["loadCloudRecordings", '$("uploadExistingAudio")']
]) {
  const start = app.indexOf("async function " + name);
  const end = app.indexOf(endMarker, start + 1);
  assert.ok(start >= 0 && end > start, "Debe existir el bloque " + name);
  const block = app.slice(start, end);
  assert.ok(block.includes("const contextGeneration=msbAccountContextGeneration;"), name + " debe capturar la generación de sesión");
  assert.ok(block.includes("cloudUser?.id===userId&&msbAccountContextGeneration===contextGeneration"), name + " debe invalidar respuestas de una sesión anterior");
}
assert.ok(app.includes('cloudClient.from("tasks").select("id,client_uid")') && app.includes('.eq("user_id", userId)'), "La búsqueda de tareas heredadas debe estar limitada al propietario autenticado");
assert.ok(app.includes('.eq("user_id", userId)\n    .order("created_at"'), "La descarga de tareas debe filtrar por user_id");
assert.ok(app.includes('filter: "user_id=eq." + subscribedUserId'), "Realtime debe suscribirse solo a cambios del usuario activo");

// Las acciones destructivas y los formularios no deben continuar si el guardado local falla
// o si el usuario cambia de cuenta mientras una confirmación asíncrona está abierta.
assert.ok(app.includes("if(!write('msb_tasks',tasks)){tasks=tasks.filter(x=>x!==task);"), "No debe vaciar el formulario ni descartar el borrador de tarea si falla el almacenamiento");
assert.ok(app.includes("if(!write('msb_tasks',tasks)){t.done=previousDone;"), "Un cambio de estado de tarea debe revertirse si falla la escritura local");
assert.ok(app.includes("deleteGeneration!==msbAccountContextGeneration"), "La eliminación de tareas debe invalidarse al cambiar de cuenta");
assert.ok(app.includes("classGeneration!==msbAccountContextGeneration"), "La eliminación de clases debe invalidarse al cambiar de cuenta");
assert.ok(app.includes("recordingGeneration"), "La eliminación de grabaciones debe conservar el propietario original");
assert.ok(app.includes("quizGeneration!==msbAccountContextGeneration"), "La eliminación de exámenes debe invalidarse al cambiar de cuenta");
assert.ok(app.includes("if(!write(\"msb_topics\",topics))"), "No debe cerrar la revisión de temario si falla el guardado local");
assert.ok(app.includes("if(!write(\"msb_quizzes\",quizzes))"), "No debe vaciar el borrador de examen si falla el guardado local");
assert.ok(app.includes("if(!writeForUser('msb_class_deletions',nextQueue,classOwnerId))return;"), "No debe eliminar clases sin persistir primero su cola de borrado");
assert.ok(app.includes("if(!writeForUser('msb_classes',remaining,classOwnerId))"), "Debe revertir la cola si no puede persistir la eliminación local de clases");
assert.ok(app.includes("if(!writeForUser('msb_file_deletions',nextQueue,libraryOwnerId))return;"), "No debe eliminar archivos sin persistir primero su cola de borrado");
assert.ok(app.includes("if(!writeForUser('msb_file_library',remaining,libraryOwnerId))"), "No debe quitar archivos de Biblioteca si no puede persistir el índice local");
assert.ok(app.includes("if(!writeForUser('msb_file_library',mergedDocs,ownerId))"), "El guardado de originales debe verificar el índice local de Biblioteca");
assert.ok(app.includes("if(!writeForUser('msb_file_library',mergedDocs,saveOwner))"), "La captura universal debe verificar el índice local de Biblioteca");


 // Review drafts are session-bound: an account switch must invalidate them before saving.
 assert.ok(app.includes("msbOcrReviewContext={ownerId:cloudUser?.id||null,generation:msbAccountContextGeneration}"));
 assert.ok(app.includes("msbVoiceReviewContext={ownerId:cloudUser?.id||null,generation:msbAccountContextGeneration,sourceText:"));
 assert.ok(app.includes("msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration}"));
 assert.ok(app.includes("msbStudyReviewContext={ownerId:analysisOwner,generation:analysisGeneration}"));
 assert.ok(app.includes("Vuelve a detectar los compromisos para guardarlos en la cuenta correcta"));
 assert.ok(app.includes("Vuelve a analizar el horario para guardarlo en la cuenta correcta"));
 assert.ok(app.includes("Vuelve a analizar el material para guardarlo en la cuenta correcta"));
 assert.ok(app.includes('document.getElementById("voiceTaskReview")?.replaceChildren()'));

 // Local persistence failures must stop sync completion instead of being ignored.
 assert.ok(app.includes("function persistExtendedSyncState(key,value,userId)"));
 assert.ok(app.includes("persistExtendedSyncState('msb_quiz_deletions',pendingQuizDeletes,userId)"));
 assert.ok(app.includes("persistExtendedSyncState('msb_file_deletions',pendingFileDeletes,userId)"));
 assert.ok(app.includes("No se pudo guardar localmente la lista de tareas sincronizada"));

 // Task metadata must survive the local -> cloud -> local round trip.
 assert.ok(app.includes('t.due_time ? "Hora límite: " + t.due_time : ""'));
 assert.ok(app.includes('t.description ? "Detalle: " + t.description : ""'));
 assert.ok(app.includes('due_time: /^([01]\\d|2[0-3]):[0-5]\\d$/.test(dueTime)?dueTime:""'));
 assert.ok(app.includes('description: detail'));
 assert.ok(app.includes("msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration}"));


 // Academic and task deletion synchronization must never ignore local write failures.
 assert.ok(app.includes("persistSyncState('msb_classes',classSnapshot,userId)"));
 assert.ok(app.includes("persistSyncState('msb_topics',topicSnapshot,userId)"));
 assert.ok(app.includes("persistSyncState('msb_class_deletions',remaining,userId)"));
 assert.ok(app.includes("persistSyncState('msb_tasks', localNow, userId)"));
 assert.ok(app.includes("No se pudo guardar la cola local de eliminaciones de tareas"));
 assert.ok(app.includes("msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration}"));
 assert.ok(app.includes("OCR + IA (respaldo)');msbScheduleReviewContext={ownerId:analysisOwner,generation:analysisGeneration}"));


 // Voice extraction must preserve the detected date, time and details and remain session-bound.
 assert.ok(app.includes('const time=document.createElement("input");time.type="time"'));
 assert.ok(app.includes('const description=document.createElement("input");description.placeholder="Detalle o instrucciones"'));
 assert.ok(app.includes('due_time:f.time.value||""'));
 assert.ok(app.includes('description:f.description.value.trim()'));
 assert.ok(app.includes("requestGeneration!==msbAccountContextGeneration"));
 // Cloud task type labels and evidence preview must work across browsers.
 
 assert.ok(app.includes("w.opener=null"));


 // Image preparation must finish before AI analysis and stale evidence selections must be discarded.
 assert.ok(app.includes('ocrPreviewUrl=URL.createObjectURL(ocrSelectedFile)'));
 assert.ok(app.includes('ocrEvidenceData=evidence;\n    $("analyzeImage").disabled=false;'));
 assert.ok(app.includes("let evidenceData=null,evidenceName='',evidenceSelectionGeneration=0"));
 assert.ok(app.includes("selection!==evidenceSelectionGeneration"));
 assert.ok(app.includes("El navegador no pudo preparar la imagen para la IA."));
 assert.ok(app.includes("URL.revokeObjectURL(ocrPreviewUrl)"));


 // Health is intentionally minimal and must not require provider configuration fields.
 assert.ok(app.includes('setMSBAIStatus("Worker en línea · IA se valida al analizar",true)'));
 assert.ok(app.includes("La configuración del proveedor de IA se comprobará al realizar un análisis"));
 assert.ok(!app.includes("if(!d.aiConfigured)"));
 // OCR is a fallback for image-reading failures, not for authentication or quota failures.
 assert.ok(app.includes("HTTP 429"));
 assert.ok(app.includes("límite mensual"));


 // A session switch must not carry private unsaved form drafts or selections into another account.
 for (const id of ["taskName","taskSubject","taskDate","taskEvidence","className","classType","classStart","classEnd","subject","topic","quizTitle","quizSubject","manualQuestion","manualOptions","manualCorrect","manualExplanation","voiceClassName","msbBackupFile","ocrRawText"]) {
   assert.ok(app.includes('"'+id+'"'), "El cambio de cuenta debe limpiar el campo "+id);
 }
 assert.ok(app.includes("selectedTaskIds.clear()"));
 assert.ok(app.includes("evidenceSelectionGeneration++"));
 assert.ok(app.includes("document.querySelectorAll('#classDaysGroup input[name=\"classDays\"]')"));
 assert.ok(app.includes('document.getElementById("evidencePreview")') || app.includes('"evidencePreview"'));


 // Manual task entry, calendar and rail must preserve the optional due time.
 assert.ok(app.includes("due_time:$('taskDueTime').value||''"));
 assert.ok(app.includes("time:t.due_time||t.dueTime||'Por entregar'"));
 assert.ok(app.includes("t.due_time||t.dueTime].filter(Boolean).join(' · ')"));
 assert.ok(app.includes('"taskDueTime"'));


 for (const id of ["taskDueTime","taskType","masterDestination","existingAudio","cloudFullName","cloudPassword","cloudPasswordConfirm","recoveryPassword","recoveryPasswordConfirm","profileFullName"]) {
   assert.ok(app.includes('"'+id+'"'), "El cambio de cuenta debe limpiar "+id);
 }


 // AI quiz generation must not inject an old account's response into a new session.
 assert.ok(app.includes("msbQuizGenerationContext={ownerId:requestOwner,generation:requestGeneration}"));
 assert.ok(app.includes("msbQuizGenerationContext=null"));
 assert.ok(app.includes("if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration"));
 assert.ok(app.includes('if(sameQuizContext())status.textContent="No se pudo generar el examen: "+err.message'));


 // Remote voice transcripts must appear immediately after their sync merge.
 assert.ok(app.includes("persistExtendedSyncState('msb_voice_transcripts',mergedTranscripts,userId);\n  if(typeof renderSavedVoiceTranscripts===\"function\")renderSavedVoiceTranscripts();"));

 // Delayed AI responses must be discarded before rendering or saving after a session switch.
 assert.ok(app.includes("if(!sameAnalysisContext())return;\n      detected=Array.isArray(ai.tasks)?ai.tasks:[]"));
 assert.ok(app.includes("if(!sameScheduleContext())return;\n      scheduleRowsDraft=msbNormalizeScheduleRows(ai.classes,'IA visual de MSB Intelligence')"));
 assert.ok(app.includes("if(!sameStudyContext())return;\n    let lines=[]"));
 assert.ok(app.includes("if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration"));
 assert.ok(app.includes("if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration)return;const sec=Math.floor((Date.now()-started)/1000)"));
 assert.ok(app.includes("msbRecordingObjectUrls.clear()"));


 // Account switching must immediately clear private library, transcripts and profile details from the old session.
 assert.ok(app.includes('masterLibrary.textContent="Inicia sesión para ver tus archivos guardados."'));
 assert.ok(app.includes('savedTranscripts.textContent="Inicia sesión para ver tus transcripciones guardadas."'));
 assert.ok(app.includes('cloudUserLabel.textContent=""'));
 assert.ok(app.includes('profileAvatar.textContent="MS"'));
 assert.ok(app.includes('"cloudEmail"'));


 for (const id of ["masterSummary","masterRouteHint","quizAIStatus","studyAIStatus","ocrStatus","scheduleProgress"]) {
   assert.ok(app.includes(id+':'), "El cambio de cuenta debe limpiar el estado "+id);
 }

 // Original-file saves must not leave IndexedDB blobs without a matching library index.
 assert.ok(app.includes("const savedOriginalIds=[];let libraryIndexSaved=false;"));
 assert.ok(app.includes("const cleanupOrphans=async()=>{await Promise.all(savedOriginalIds.map(id=>deleteMSBOriginal(id)"));
 assert.ok(app.includes("const latestDocs=readForUser('msb_file_library',[],saveOwner),newIds=new Set(newDocs.flatMap"));
 assert.ok(app.includes("const saveButton=$('saveMasterContent');if(saveButton.disabled)return;saveButton.disabled=true;"));
 assert.ok(app.includes('for(const id of ["addTask","saveOriginalFiles","saveMasterContent"])'));

 // Execute the real account-reset routine with a minimal DOM/media harness.
 const resetStart=app.indexOf("function msbClearAccountTransientState()");
 const resetEnd=app.indexOf("\n\nasync function cloudRefreshSession",resetStart);
 assert.ok(resetStart>=0&&resetEnd>resetStart,"Debe existir la rutina de limpieza de sesión");
 const resetFunction=app.slice(resetStart,resetEnd);
 const resetIds=["addTask","saveOriginalFiles","saveMasterContent","recordStatus","recordStart","recordStop","markImportant","generateQuizAI","quizProgressPanel","masterFiles","masterDestination","studyFiles","studyCamera","voiceTranscript","voiceClassName","voiceTranscriptSearch","studyOutlineText","subject","topic","masterTitle","masterSubject","masterExtract","ocrImage","ocrCamera","ocrRawText","scheduleImage","scheduleCamera","existingAudio","cloudFullName","cloudEmail","cloudPassword","cloudPasswordConfirm","recoveryPassword","recoveryPasswordConfirm","profileFullName","taskName","taskSubject","taskDate","taskDueTime","taskType","taskEvidence","taskCamera","className","classType","classStart","classEnd","quizTitle","quizSubject","manualQuestion","manualOptions","manualCorrect","manualExplanation","msbBackupFile","masterReview","studyOutlineReview","scheduleReview","ocrReview","ocrProgressWrap","voiceTaskReview","masterLibrary","masterLibraryCount","savedVoiceTranscripts","cloudUser","profileNameSaved","profileNameEditor","profileNameLabel","profileAvatar","profileStatus","evidencePreview","ocrPreview","ocrTaskList","ocrConfidence","scheduleRows","markers","recordings","masterFileInfo","studyFileInfo","masterStatus","masterSummary","masterRouteHint","quizAIStatus","studyAIStatus","ocrStatus","scheduleProgress","cloudRecordings","railVoiceClasses","railVoiceTranscriptCount","msbAdminNav","msbAdmin","admUsers","admActive","admErrors","admCritical","admAiTotal","admAiCompleted","admAiFailed","admAiPending","admStatus","admServices","admProviders","admModels","admIncidents"];
 const resetElements=new Map(resetIds.map(id=>[id,{value:"private-"+id,textContent:"private-"+id,disabled:true,checked:true,children:[],classList:{add(){},remove(){},contains(){return false},toggle(){}},replaceChildren(){this.children=[];this.textContent="";}}]));
 const classDayChecks=[{checked:true},{checked:true}],revokedUrls=[];
 const resetDocument={getElementById(id){return resetElements.get(id)||null;},querySelectorAll(){return classDayChecks;}};
 const resetURL={revokeObjectURL(url){revokedUrls.push(url);}};
 const resetWindow={};
 const resetState=vm.runInNewContext(`(()=> {
  let recorderStopped=0,tracksStopped=0;
  let msbOcrReviewContext={},msbVoiceReviewContext={},msbScheduleReviewContext={},msbStudyReviewContext={};
  let msbRecordingGeneration=2,msbRecordingObjectUrls=new Set(["blob:recording"]);
  let selectedTaskIds=new Set(["task"]),evidenceSelectionGeneration=3,evidenceData="private",evidenceName="private.jpg";
  let recorder={state:"recording",stop(){recorderStopped++;}};
  let stream={getTracks(){return [{stop(){tracksStopped++;}}];}};
  let chunks=[1],marks=[1],startedAt=12,quizzes=[1],quizDraftQuestions=[1],msbQuizGenerationContext={};
  let masterSelectedFiles=[1],masterAnalysis={},studySelectedFiles=[1],scheduleRowsDraft=[1];
  let ocrSelectedFile={},ocrPreviewUrl="blob:ocr",ocrEvidenceData="private",scheduleImageFile={},schedulePreviewUrl="blob:schedule";
  let msb7AdminAuthorizedUserId="A";
  const renderQuizList=()=>{},renderQuizDraft=()=>{},showTab=()=>{},renderVoiceRail=()=>{};
  ${resetFunction}
  msbClearAccountTransientState();
  return {msbRecordingGeneration,evidenceSelectionGeneration,evidenceData,evidenceName,selectedTaskCount:selectedTaskIds.size,quizCount:quizzes.length,quizDraftCount:quizDraftQuestions.length,quizContext:msbQuizGenerationContext,masterCount:masterSelectedFiles.length,studyCount:studySelectedFiles.length,scheduleCount:scheduleRowsDraft.length,ocrSelectedFile,ocrPreviewUrl,ocrEvidenceData,scheduleImageFile,schedulePreviewUrl,adminId:msb7AdminAuthorizedUserId,recorderStopped,tracksStopped,recordingUrlCount:msbRecordingObjectUrls.size};
 })()`,{document:resetDocument,URL:resetURL,window:resetWindow});
 assert.equal(resetState.msbRecordingGeneration,3);
 assert.equal(resetState.evidenceSelectionGeneration,4);
 assert.equal(resetState.evidenceData,null);
 assert.equal(resetState.evidenceName,"");
 assert.equal(resetState.selectedTaskCount,0);
 assert.equal(resetState.quizCount,0);
 assert.equal(resetState.quizDraftCount,0);
 assert.equal(resetState.quizContext,null);
 assert.equal(resetState.masterCount,0);
 assert.equal(resetState.studyCount,0);
 assert.equal(resetState.scheduleCount,0);
 assert.equal(resetState.ocrSelectedFile,null);
 assert.equal(resetState.ocrPreviewUrl,null);
 assert.equal(resetState.ocrEvidenceData,null);
 assert.equal(resetState.scheduleImageFile,null);
 assert.equal(resetState.schedulePreviewUrl,null);
 assert.equal(resetState.adminId,null);
 assert.equal(resetState.recorderStopped,1);
 assert.equal(resetState.tracksStopped,1);
 assert.equal(resetState.recordingUrlCount,0);
 assert.ok(["blob:recording","blob:ocr","blob:schedule"].every(url=>revokedUrls.includes(url)));
 assert.ok(["taskName","taskSubject","taskDate","taskDueTime","taskEvidence","cloudPassword","profileFullName"].every(id=>resetElements.get(id).value===""));
 assert.ok(classDayChecks.every(item=>!item.checked));
 assert.ok(resetElements.get("masterLibrary").textContent.includes("Inicia sesión"));
 assert.ok(resetElements.get("savedVoiceTranscripts").textContent.includes("Inicia sesión"));


 // Cancelling/replacing a capture review must stop its in-flight save from routing old files.
 assert.ok(app.includes("&&masterAnalysis===analysisSnapshot"));
 assert.ok(app.includes("$('cancelMasterReview').onclick=()=>{$('masterReview').classList.add('hidden');masterAnalysis=null;$('saveMasterContent').disabled=false;}"));
 assert.ok(app.includes("finally{if(saveGeneration===msbAccountContextGeneration&&(cloudUser?.id||null)===saveOwner)saveButton.disabled=false;}"));

 assert.ok(app.includes('\\b401\\b|\\b403\\b|\\b429\\b'), "Los códigos HTTP de autenticación y cuota deben detectarse por palabra completa");

 // Imported task types should be normalized into the supported Spanish labels.
 assert.ok(app.includes("function msbNormalizeTaskType(value)"));
 assert.ok(app.includes('if(/examen|exam|quiz|parcial/.test(type))return "Examen"'));
 assert.ok(app.includes('if(/trabajo|project|proyecto|exposici|ensayo|informe/.test(type))return "Trabajo"'));
 assert.ok(app.includes("type: msbNormalizeTaskType(r.task_type)"));
 assert.ok(app.includes("type:msbNormalizeTaskType(t.task_type)"));

 // Failed local IndexedDB deletes remain retryable in the account-scoped file deletion queue.
 assert.ok(app.includes("local_id:doc.id"));
 assert.ok(app.includes("const localOriginalId=item.local_id||item.client_uid;\n      if(localOriginalId){await deleteMSBOriginal(localOriginalId);if(!isCurrent())return;}"));

 // Scanned PDFs should OCR only pages without selectable text and release temporary canvases.
 assert.ok(app.includes("else missingTextPages.push(n)"));
 assert.ok(app.includes("window.Tesseract.recognize(canvas,'spa')"));
 assert.ok(app.includes("finally{canvas.width=0;canvas.height=0;}"));
 assert.ok(app.includes("ocr:ocrUsed"));

 assert.ok(app.includes("se aplicó OCR de respaldo a páginas escaneadas; revisa nombres, fechas y horas antes de guardar"));
 assert.ok(app.includes("No infieras el contenido omitido."));

 // Task evidence UI must not accept PDFs as empty image attachments.
 assert.ok(app.includes("Las evidencias de tareas deben ser imágenes. Guarda el PDF en Biblioteca para conservarlo."));

 assert.ok(app.includes("No se pudo preparar esta imagen como evidencia. Selecciona otra imagen o continúa sin adjunto."));

 assert.ok(app.includes("if(!window.Tesseract)await loadExternalScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'"), "El OCR de imágenes debe cargar Tesseract solo si el respaldo se necesita");

 // Replacing source images invalidates old review drafts so they cannot be saved against new evidence.
 assert.ok(app.includes('msbOcrReviewContext=null;$("ocrTaskList").replaceChildren();$("ocrReview").classList.add("hidden")'));
 assert.ok(app.includes('msbStudyReviewContext=null;window.msbStudySourceText="";$("studyOutlineReview").classList.add("hidden");$("studyOutlineText").value=""'));
 assert.ok(app.includes('function setStudyFiles(files)'));
 // AI quiz responses must be discarded if the originating account changes while the request is pending.
 assert.ok(app.includes("if(!sameQuizContext()||msbQuizGenerationContext?.generation!==requestGeneration||msbQuizGenerationContext?.ownerId!==requestOwner)return"));
 // Partial file extraction must be disclosed to the user and AI rather than presented as complete.
 assert.ok(app.includes("el archivo es más extenso de lo que se procesó; la lectura quedó parcial"));


 // OCR image preprocessing is also selection-generation-bound; an older image cannot overwrite a newer one.
 assert.ok(app.includes("ocrEvidenceSelectionGeneration=0"));
 assert.ok(app.includes("const selectionGeneration=++ocrEvidenceSelectionGeneration"));
 assert.ok(app.includes("selectionGeneration!==ocrEvidenceSelectionGeneration||evidenceFile!==ocrSelectedFile"));
 assert.ok(app.includes("ocrEvidenceSelectionGeneration++"));


 assert.ok(app.includes("analysisSelectionGeneration=ocrEvidenceSelectionGeneration"));
 assert.ok(app.includes("analysisSelectionGeneration===ocrEvidenceSelectionGeneration&&analysisFile===ocrSelectedFile"));
 assert.ok(app.includes('if(sameAnalysisContext())$("analyzeImage").disabled=false'));


 // Universal capture drafts are invalidated whenever the selected file set changes.
 assert.ok(app.includes("masterSelectionGeneration=0"));
 assert.ok(app.includes("masterSelectionGeneration++;masterAnalysis=null"));
 assert.ok(app.includes("selectionGeneration===masterSelectionGeneration"));
 assert.ok(app.includes("if(typeof masterSelectionGeneration!==\"undefined\")masterSelectionGeneration++"));
 assert.ok(app.includes("finally{if(sameCaptureContext())btn.disabled=false;}"));


 // OCR fallback is reserved for visual extraction errors, not network outages or timeouts.
 assert.ok(app.includes("networkerror"));
 assert.ok(app.includes("failed to fetch"));
 assert.ok(app.includes("timed out"));


 // Schedule and study analyses are invalidated if their source file selection changes mid-request.
 assert.ok(app.includes("scheduleSelectionGeneration=0"));
 assert.ok(app.includes("scheduleSelectionGeneration++;scheduleImageFile=file||null"));
 assert.ok(app.includes("selectionGeneration===scheduleSelectionGeneration&&analysisFile===scheduleImageFile"));
 assert.ok(app.includes('finally{if(sameScheduleContext())button.disabled=false;}'));
 assert.ok(app.includes("let studySelectionGeneration=0"));
 assert.ok(app.includes("studySelectionGeneration++;msbStudyReviewContext=null"));
 assert.ok(app.includes("selectionGeneration===studySelectionGeneration"));
 assert.ok(app.includes('finally{if(sameStudyContext())$("analyzeStudyImages").disabled=false;}'));


 // Voice review drafts cannot be saved after the transcript changes.
 assert.ok(app.includes("function renderVoiceTaskReview(tasksFound,sourceText)"));
 assert.ok(app.includes('msbVoiceReviewContext.sourceText!==$("voiceTranscript").value.trim()'));
 assert.ok(app.includes("requestText!==$("+"\"voiceTranscript\""+").value.trim()"));
 // AI-generated exams are discarded if the source outline or source mode changes during generation.
 assert.ok(app.includes('const status=$("quizAIStatus"),sourceMode=$("quizSource").value;'));
 assert.ok(app.includes('if(sourceMode!==$("quizSource").value||currentSource!==source)'));


 // Recording cannot start a second capture before the previous stop event snapshots and processes its blob.
 assert.ok(app.includes("const ownerId=cloudUser?.id||null,recordingGeneration=msbRecordingGeneration;"));
 assert.ok(app.includes("$('recordStart').disabled=true;"));
 assert.ok(app.includes("finally{if(isCurrentRecording())$('recordStart').disabled=false;}"));
 assert.ok(app.includes("recorder.stop();$('recordStop').disabled=true;$('markImportant').disabled=true;"));
 assert.ok(!app.includes("recorder.stop();$('recordStart').disabled=false"));


 assert.ok(app.includes('$("voiceTranscript").addEventListener("input",()=>{msbVoiceReviewContext=null;$("voiceTaskReview").replaceChildren();})'));
 assert.ok(app.includes("msbVoiceReviewContext=null;$(\"voiceTaskReview\").replaceChildren()"));


 assert.ok(app.includes("contextGeneration=msbAccountContextGeneration,selectionGeneration=masterSelectionGeneration"));
 assert.ok(app.includes("selectionGeneration===masterSelectionGeneration;"));

console.log("MSB account-scoped storage and session-boundary checks: OK");
