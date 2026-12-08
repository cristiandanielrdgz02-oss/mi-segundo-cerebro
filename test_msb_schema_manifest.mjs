import fs from "node:fs";
import assert from "node:assert/strict";
const manifest=JSON.parse(fs.readFileSync(new URL("./supabase/recovery/production_schema_manifest_2026-12-03.json",import.meta.url),"utf8"));
const snapshot=fs.readFileSync(new URL("./supabase/recovery/production_schema_snapshot_2026-12-03.sql",import.meta.url),"utf8");
assert.equal(manifest.schema_version,1);
assert.equal(manifest.snapshot.production_mutations,false);
assert.equal(manifest.snapshot.data_rows_exported,false);
assert.equal(manifest.inventory.public_tables,17);
assert.equal(manifest.inventory.columns,118);
assert.equal(manifest.inventory.constraints,70);
assert.equal(manifest.inventory.indexes,50);
assert.equal(manifest.inventory.policies,21);
assert.equal(manifest.inventory.all_public_tables_rls_enabled,true);
assert.equal(manifest.tables.length,manifest.inventory.public_tables);
assert.equal(new Set(manifest.tables).size,manifest.tables.length);
assert.equal(manifest.remote_migrations.length,15);
assert.equal(manifest.repository_migrations.length,15);
assert.equal(manifest.reconciliation.remote_migration_count,15);
assert.equal(manifest.reconciliation.repository_sql_count,15);
assert.equal(manifest.reconciliation.exact_version_matches,15);
assert.equal(manifest.reconciliation.unmapped_remote_migrations.length,0);
assert.equal(manifest.functions.length,manifest.inventory.functions);
assert.equal(manifest.baseline_status,"ddl_snapshot_captured_review_required");
assert.equal(manifest.restore_smoke.status,"passed");
assert.equal(manifest.restore_smoke.postgres_major,17);
assert.equal(manifest.verification.live_catalog_counts.public_tables,manifest.inventory.public_tables);
assert.equal(manifest.verification.live_catalog_counts.columns,manifest.inventory.columns);
assert.equal(manifest.verification.live_catalog_counts.constraints,manifest.inventory.constraints);
assert.equal(manifest.verification.live_catalog_counts.indexes,manifest.inventory.indexes);
assert.equal(manifest.verification.live_catalog_counts.policies,manifest.inventory.policies);
assert.equal(manifest.verification.live_catalog_counts.unvalidated_foreign_keys,0);
assert.equal(manifest.verification.live_catalog_counts.invalid_or_not_ready_indexes,0);
assert.equal(manifest.verification.relational_orphan_audit.cross_owner_attachments,0);
assert.equal(manifest.verification.storage_orphan_audit.unreferenced_msbf_files_objects,1);
assert.equal(manifest.verification.storage_orphan_audit.unreferenced_voice_recording_objects,1);
assert.ok(manifest.baseline_blockers.length>=4);
assert.equal(manifest.ddl_snapshot.captured_sections.tables,17);
assert.equal(manifest.ddl_snapshot.captured_sections.constraints,70);
assert.equal(manifest.ddl_snapshot.captured_sections.non_constraint_indexes,27);
assert.equal(manifest.ddl_snapshot.captured_sections.rls_enabled,17);
assert.equal(manifest.ddl_snapshot.captured_sections.public_policies,21);
assert.equal(manifest.ddl_snapshot.captured_sections.public_functions,7);
assert.equal(manifest.ddl_snapshot.captured_sections.public_triggers,3);
assert.equal(manifest.ddl_snapshot.captured_sections.auth_users_trigger,1);
assert.equal(manifest.ddl_snapshot.captured_sections.storage_object_policies,7);
assert.equal(manifest.storage.buckets.length,2);
assert.equal(manifest.storage.buckets.find(x=>x.name==="voice-recordings")?.public,false);
assert.equal(manifest.ddl_snapshot.captured_sections.project_event_triggers,1);
assert.ok(snapshot.includes("CREATE TABLE public.attachments"));
assert.ok(snapshot.includes("CREATE POLICY msb_files_storage_insert_own ON storage.objects"));
assert.ok(snapshot.includes("CREATE POLICY voice_storage_insert_own ON storage.objects"));
assert.ok(snapshot.includes("CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users"));
assert.ok(snapshot.includes("ALTER TABLE public.msb_telemetry_events ENABLE ROW LEVEL SECURITY"));
assert.ok(snapshot.includes("ALTER DEFAULT PRIVILEGES FOR ROLE postgres"));
assert.ok(snapshot.includes("CREATE EVENT TRIGGER ensure_rls ON ddl_command_end"));
assert.ok(snapshot.includes("REVIEW ONLY: do not run against production"));
// Migraciones posteriores a la instantánea: todo archivo local debe estar registrado.
const post=manifest.post_snapshot_migrations||[];
// Migraciones revisadas en el repositorio que aún NO se aplicaron en producción:
// deben declarar su estado y el cambio de inventario que exigirá una instantánea nueva.
const pending=manifest.pending_production_migrations||[];
for(const m of pending){
  assert.match(m.version,/^\d{14}$/);
  assert.equal(m.file,m.version+"_"+m.name+".sql");
  assert.equal(m.status,"pending_review_not_applied","Una migración pendiente no puede figurar como aplicada");
  assert.ok(m.inventory_delta&&typeof m.inventory_delta==="object","Debe declarar su cambio de inventario");
  assert.ok(!post.some(x=>x.version===m.version),"No puede estar pendiente y aplicada a la vez");
}
const localMigrations=fs.readdirSync(new URL("./supabase/migrations/",import.meta.url)).filter(f=>f.endsWith(".sql")).sort();
assert.deepEqual(localMigrations,[...manifest.repository_migrations,...post.map(x=>x.file),...pending.map(x=>x.file)].sort(),"Cada migración local debe figurar en el manifiesto");
for(const m of post){
  assert.match(m.version,/^\d{14}$/);
  assert.equal(m.file,m.version+"_"+m.name+".sql");
  if(m.changes_inventory_counts===false)continue;
  // Una migración aplicada que cambie el inventario debe declarar su delta y la
  // verificación en vivo debe coincidir con instantánea + deltas acumulados.
  assert.equal(m.changes_inventory_counts,true);
  assert.ok(m.inventory_delta&&typeof m.inventory_delta==="object","Debe declarar su cambio de inventario");
  assert.ok(m.verified_live&&typeof m.verified_live==="object","Debe registrar la verificación en vivo");
  const upTo=post.slice(0,post.indexOf(m)+1).filter(x=>x.inventory_delta);
  const expected=key=>(manifest.inventory[key]??0)+upTo.reduce((n,x)=>n+(x.inventory_delta[key]??0),0);
  assert.equal(m.verified_live.functions,expected("functions"),"Funciones en vivo = instantánea + deltas");
  assert.equal(m.verified_live.public_triggers,(manifest.inventory.triggers)+upTo.reduce((n,x)=>n+(x.inventory_delta.public_triggers??0),0),"Triggers en vivo = instantánea + deltas");
  assert.equal(m.verified_live.public_tables,expected("public_tables"));
  assert.equal(m.verified_live.policies,expected("policies"));
}
assert.ok(!("pending_production_migrations" in manifest)||Array.isArray(manifest.pending_production_migrations));
// Historial remoto verificado en vivo: instantánea (15) + una por migración aplicada después.
post.forEach((m,i)=>assert.equal(m.verified_live.remote_migrations,manifest.remote_migrations.length+i+1,"Historial remoto de "+m.version));
// Toda tabla que index.html escucha por Realtime debe pertenecer a la publicación;
// si falta una, el servidor rechaza la suscripción del canal completo.
const html=fs.readFileSync(new URL("./index.html",import.meta.url),"utf8");
const listened=[...new Set([...html.matchAll(/"postgres_changes",\s*\{[^}]*table:\s*"([a-z_]+)"/g)].map(x=>x[1]))];
assert.ok(listened.length>=6,"Debe detectar las tablas escuchadas por Realtime");
for(const t of listened)assert.ok(manifest.realtime_publication_tables.includes(t),"La tabla "+t+" debe estar en supabase_realtime");
console.log("MSB production schema manifest and DDL snapshot checks: OK");
