/**
 * Script de pruebas para el Webhook de Mercado Pago en localhost
 *
 * Modos de ejecución:
 * 1) Suite simulada completa (rejected, pending, approved, idempotencia, refunded):
 *    npm run test:webhook
 *
 * 2) Probar contra un payment_id REAL creado en el Sandbox de Mercado Pago (TEST-...):
 *    node scripts/test-webhook.mjs --payment-id=1234567890
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

function getArgValue(prefix) {
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : null;
}

async function testWebhook(description, payload, queryString = '') {
  console.log(`\n======================================================`);
  console.log(`▶ EJECUTANDO: ${description}`);
  console.log(`======================================================`);

  const targetUrl = `${BASE_URL}/api/webhooks/mercadopago${queryString}`;

  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const status = res.status;
    const data = await res.json();

    console.log(`URL: ${targetUrl}`);
    console.log(`HTTP Status: ${status}`);
    console.log(`Respuesta:`, JSON.stringify(data, null, 2));

    return { status, data };
  } catch (error) {
    console.error(`Error de conexión al servidor (${BASE_URL}):`, error.message);
    console.log('Asegúrate de que el servidor esté corriendo (`npm run dev`).');
    return null;
  }
}

async function runRealPaymentCheck(paymentId) {
  console.log('Ejecutando prueba de Webhook contra pago REAL en Mercado Pago...');
  const query = `?type=payment&data.id=${encodeURIComponent(paymentId)}`;
  await testWebhook(
    `Webhook real (type=payment, data.id=${paymentId})`,
    { type: 'payment', data: { id: paymentId } },
    query
  );
}

async function runSimulationSuite() {
  console.log('Iniciando batería de pruebas del Webhook de Mercado Pago...');
  console.log(`Objetivo: ${BASE_URL}/api/webhooks/mercadopago`);

  const randomId = Math.floor(100000 + Math.random() * 900000);
  const testEmail = `alumno.simulado.${randomId}@gmail.com`;

  const checks = [];

  // 1. Pago RECHAZADO: No debe conceder acceso ni crear nada
  const r1 = await testWebhook(
    '1. Pago RECHAZADO (rejected) -> Debe ignorar y responder granted: false',
    {
      id: `TEST-REJ-${randomId}`,
      type: 'payment',
      _is_simulation: true,
      status: 'rejected',
      email: testEmail,
      amount: 35000,
    }
  );
  checks.push({ name: 'rejected', ok: r1?.status === 200 && r1?.data?.granted === false });

  // 2. Pago PENDIENTE: No debe conceder acceso
  const r2 = await testWebhook(
    '2. Pago PENDIENTE (pending) -> No debe otorgar acceso aún',
    {
      id: `TEST-PEND-${randomId}`,
      type: 'payment',
      _is_simulation: true,
      status: 'pending',
      email: testEmail,
      amount: 35000,
    }
  );
  checks.push({ name: 'pending', ok: r2?.status === 200 && r2?.data?.granted === false });

  // 3. Pago APROBADO: Debe procesar, registrar matrícula y enviar email
  const approvedPaymentId = `TEST-APP-${randomId}`;
  const r3 = await testWebhook(
    '3. Pago APROBADO (approved) -> Procesa, enrola y despacha email',
    {
      id: approvedPaymentId,
      type: 'payment',
      _is_simulation: true,
      status: 'approved',
      email: testEmail,
      first_name: 'Carlos',
      last_name: 'Simulación',
      amount: 45000,
      course_id: '11111111-1111-1111-1111-111111111111',
    }
  );
  checks.push({ name: 'approved', ok: r3?.status === 200 && r3?.data?.success === true });

  // 4. IDEMPOTENCIA: Reenviar el mismo pago aprobado
  const r4 = await testWebhook(
    '4. IDEMPOTENCIA (mismo payment_id) -> Debe detectar already_processed: true',
    {
      id: approvedPaymentId,
      type: 'payment',
      _is_simulation: true,
      status: 'approved',
      email: testEmail,
    }
  );
  checks.push({
    name: 'idempotencia',
    ok: r4?.status === 200 && r4?.data?.already_processed === true,
  });

  // 5. REEMBOLSO (refunded): Debe revocar acceso en enrollments
  const r5 = await testWebhook(
    '5. REEMBOLSO (refunded) -> Debe revocar acceso (action: access_revoked)',
    {
      id: approvedPaymentId,
      type: 'payment',
      _is_simulation: true,
      status: 'refunded',
      email: testEmail,
    }
  );
  checks.push({
    name: 'refunded',
    ok: r5?.status === 200 && r5?.data?.action === 'access_revoked',
  });

  console.log('\n======================================================');
  console.log('RESUMEN DE VERIFICACIÓN:');
  for (const chk of checks) {
    console.log(`  ${chk.ok ? '✔' : '✗'} ${chk.name}`);
  }
  const allPassed = checks.every((c) => c.ok);
  console.log(
    allPassed
      ? '✔ Simulación de Webhooks finalizada con éxito (5/5).'
      : '⚠ Algunos escenarios fallaron. Revisá los logs arriba.'
  );
  console.log('======================================================\n');
}

const realPaymentId = getArgValue('--payment-id=');
if (realPaymentId) {
  runRealPaymentCheck(realPaymentId);
} else {
  runSimulationSuite();
}
