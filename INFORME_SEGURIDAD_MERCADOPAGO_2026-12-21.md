# Informe de Seguridad Final - Integración Mercado Pago

## Resumen Ejecutivo

La integración de Mercado Pago en ClickAgro ha sido evaluada bajo las credenciales reales de producción. Aunque el diseño general es sólido y cumple con las mejores prácticas de seguridad, se identificaron varias áreas críticas que requieren atención antes del despliegue en producción.

### Estado Actual
- **Validación de Webhooks**: Implementada correctamente con HMAC-SHA256 y `crypto.timingSafeEqual`.
- **Manejo de Credenciales**: No hay hardcoding; se usan variables de entorno y base de datos.
- **Validaciones de Datos**: Buenas prácticas en general, pero con algunas mejoras posibles.
- **Idempotencia**: Controlada en el código, pero con riesgo residual de duplicados.
- **HTTPS y URLs Públicas**: Configuración correcta para entornos de producción.

## Hallazgos y Recomendaciones

### 🔴 CRÍTICOS (Bloqueo antes de producción)

1. **`MP_WEBHOOK_SECRET` vacío en `.env.local`**
   - **Impacto**: En producción, todos los webhooks de Mercado Pago devolverán un error 503 y **ningún pago se procesará**.
   - **Solución**: Configurar una clave HMAC de al menos 32 caracteres en la variable de entorno `MP_WEBHOOK_SECRET`.

2. **`loadMercadoPagoSettings()` desordenada**
   - **Impacto**: En producción, el secreto del webhook puede estar desactualizado en la caché de la base de datos.
   - **Solución**: Sincronizar la caché de credenciales antes de verificar el secreto.

### 🟠 ALTOS

3. **Falta de protección contra replay en `verifyMercadoPagoWebhookSignature`**
   - **Impacto**: Un atacante podría reproducir un webhook capturado indefinidamente.
   - **Solución**: Validar que el timestamp (`ts`) no sea mayor a 5 minutos del actual.

4. **Validación de `paymentId` en el lugar equivocado**
   - **Impacto**: Un atacante podría forzar llamadas a la API de Mercado Pago con IDs malformados.
   - **Solución**: Validar el formato del `paymentId` antes de consultar la API.

5. **Falta de constraint UNIQUE en `enrollments.payment_id`**
   - **Impacto**: Dos webhooks simultáneos para el mismo pago podrían crear matrículas duplicadas.
   - **Solución**: Añadir una constraint `UNIQUE` en la columna `payment_id` de la tabla `enrollments`.

### 🟡 MEDIOS

6. **`error.message` expuesto al cliente**
   - **Impacto**: Exposición de detalles internos que podrían ayudar a un atacante.
   - **Solución**: Ocultar detalles sensibles en las respuestas de error.

7. **`user_id` en el body del checkout**
   - **Impacto**: Permite comprar en nombre de otro usuario si se conoce el `user_id`.
   - **Solución**: Validar que el `user_id` coincida con el usuario autenticado.

### 🔵 BAJOS

8. **Validación de email básica**
   - **Impacto**: Menor riesgo, pero se recomienda usar una regex más robusta.
   - **Solución**: Usar una expresión regular para validar emails.

9. **`mpClient` legacy con placeholder**
   - **Impacto**: No es crítico, pero debe eliminarse para evitar confusión.
   - **Solución**: Eliminar el placeholder y documentar que solo se usa para compatibilidad retroactiva.

10. **`MASTER_ADMIN_EMAIL` hardcodeado**
    - **Impacto**: Menor riesgo, pero se recomienda usar una variable de entorno.
    - **Solución**: Reemplazar con una variable de entorno.

## Mitigaciones Recomendadas

### Mitigación para CRÍTICOS

1. **Configurar `MP_WEBHOOK_SECRET`**
   ```bash
   MP_WEBHOOK_SECRET=tu_clave_hmac_de_32_caracteres_aleatorios
   ```

2. **Sincronizar caché antes de verificar secreto**
   ```typescript
   // En src/app/api/webhooks/mercadopago/route.ts
   await loadMercadoPagoSettings({ force: true }); // Forzar recarga de caché
   const webhookSecret = getMercadoPagoWebhookSecret();
   if (!webhookSecret) {
     // Manejar error
   }
   ```

### Mitigación para ALTOS

3. **Validar timestamp en `verifyMercadoPagoWebhookSignature`**
   ```typescript
   // En src/lib/mercadopago.ts
   const currentTime = Math.floor(Date.now() / 1000);
   const maxAllowedTimeDiff = 300; // 5 minutos
   if (Number(ts) > currentTime + maxAllowedTimeDiff) {
     return { valid: false, skipped: false, reason: 'timestamp_too_far_in_future' };
   }
   ```

4. **Validar `paymentId` antes de consultar la API**
   ```typescript
   // En src/app/api/webhooks/mercadopago/route.ts
   if (!/^[a-zA-Z0-9_-]{10,}$/.test(paymentId)) {
     return NextResponse.json(
       { received: true, ignored: true, reason: 'invalid_payment_id_format' },
       { status: 200 }
     );
   }
   ```

5. **Añadir constraint UNIQUE en `enrollments.payment_id`**
   ```sql
   ALTER TABLE enrollments ADD CONSTRAINT unique_payment_id UNIQUE (payment_id);
   ```

### Mitigación para MEDIOS

6. **Ocultar detalles sensibles en errores**
   ```typescript
   // En src/app/api/webhooks/mercadopago/route.ts
   return NextResponse.json(
     { error: 'Error interno en el webhook' },
     { status: 500 }
   );
   ```

7. **Validar `user_id` en el checkout**
   ```typescript
   // En src/app/api/checkout/preference/route.ts
   if (user_id && resolvedUserId !== user_id) {
     return NextResponse.json(
       { error: 'El ID de usuario no coincide con la sesión actual' },
       { status: 403 }
     );
   }
   ```

## Conclusión

La integración de Mercado Pago en ClickAgro es **segura en su diseño general**, pero requiere las correcciones mencionadas para garantizar un despliegue sin riesgos. Las áreas críticas deben ser abordadas antes de pasar a producción.

### Acciones Recomendadas
1. Configurar `MP_WEBHOOK_SECRET`.
2. Aplicar las mitigaciones para los hallazgos ALTOS y MEDIOS.
3. Realizar pruebas de seguridad adicionales con herramientas como OWASP ZAP.

Con estas correcciones, la integración estará lista para un despliegue seguro en producción.