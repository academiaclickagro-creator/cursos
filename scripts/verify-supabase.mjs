import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Leer .env.local de forma segura ignorando comentarios y comillas envolventes
const env = {};
if (fs.existsSync('.env.local')) {
  const envFile = fs.readFileSync('.env.local', 'utf-8');
  envFile.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) return;
    const k = trimmed.slice(0, eqIndex).trim();
    const v = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (k) env[k] = v;
  });
}

const url = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('--- TEST DE VERIFICACIÓN DE CLAVES Y MIGRACIONES SUPABASE ---');
console.log('URL:', url || '(no configurada)');

if (!url || !anonKey || !serviceKey) {
  console.error('❌ Faltan variables en .env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY).');
  process.exit(1);
}

async function testKeys() {
  let hasErrors = false;

  // 1. Probar Service Role Key
  console.log('\n1. Probando SUPABASE_SERVICE_ROLE_KEY...');
  try {
    const adminClient = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: users, error: usersErr } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });
    if (usersErr) {
      console.error('❌ Error en service_role auth.admin:', usersErr.message);
      hasErrors = true;
    } else {
      console.log('✅ SUPABASE_SERVICE_ROLE_KEY FUNCIONA CORRECTAMENTE!');
      console.log(`   Acceso administrativo verificado. Muestra consultada: ${users?.users?.length ?? 0}`);
    }

    const { error: profErr } = await adminClient.from('profiles').select('id').limit(1);
    if (profErr) {
      console.error('❌ Error consultando tabla profiles con service_role:', profErr.message);
      hasErrors = true;
    } else {
      console.log('✅ Conexión con PostgreSQL (RLS Bypass) verificada con éxito.');
    }

    // 2. Verificar migraciones recientes (site_settings, cursos con Zoom/UNLZ y course_access_tracking)
    console.log('\n2. Verificando migraciones recientes en PostgreSQL...');

    const { error: coursesMigErr } = await adminClient
      .from('courses')
      .select('id, live_at, zoom_link, certification_type')
      .limit(1);
    if (coursesMigErr) {
      console.error('❌ Faltan columnas migradas en courses (live_at, zoom_link, certification_type):', coursesMigErr.message);
      hasErrors = true;
    } else {
      console.log('✅ Migraciones de courses verificadas (live_at, zoom_link, certification_type).');
    }

    const { error: trackingErr } = await adminClient
      .from('course_access_tracking')
      .select('id, user_id, course_id, first_accessed_at, expires_at')
      .limit(1);
    if (trackingErr) {
      console.error('❌ Falta tabla course_access_tracking (ejecutar supabase/migrations/add_course_access_tracking.sql):', trackingErr.message);
      hasErrors = true;
    } else {
      console.log('✅ Tabla course_access_tracking verificada (vigencia de 4 meses).');
    }

    const { error: settingsErr } = await adminClient
      .from('site_settings')
      .select('id, key, value')
      .limit(1);
    if (settingsErr) {
      console.error('❌ Falta tabla site_settings (ejecutar supabase/3_site_settings.sql):', settingsErr.message);
      hasErrors = true;
    } else {
      console.log('✅ Tabla site_settings verificada.');
    }
  } catch (err) {
    console.error('❌ Fallo al inicializar adminClient:', err.message);
    hasErrors = true;
  }

  // 3. Probar Anon Key
  console.log('\n3. Probando NEXT_PUBLIC_SUPABASE_ANON_KEY...');
  try {
    const anonClient = createClient(url, anonKey);
    const { data, error } = await anonClient.from('courses').select('id, title').limit(1);
    if (error) {
      console.error('❌ Error con NEXT_PUBLIC_SUPABASE_ANON_KEY:', error.message);
      hasErrors = true;
    } else {
      console.log('✅ NEXT_PUBLIC_SUPABASE_ANON_KEY FUNCIONA CORRECTAMENTE!');
      console.log(`   Consulta anónima exitosa. Cursos leídos: ${data?.length ?? 0}`);
    }
  } catch (err) {
    console.error('❌ Fallo con anonClient:', err.message);
    hasErrors = true;
  }

  if (hasErrors) {
    process.exit(1);
  }
}

testKeys();
