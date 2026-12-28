"use strict";exports.id=4717,exports.ids=[4717],exports.modules={74876:(e,a,o)=>{o.d(a,{F:()=>i});var r=o(18316),t=o(64450);async function i({agendaIds:e,includesGiftDigitalAgenda:a=!1,buyerName:o,buyerEmail:i,buyerPhone:n,amountPaid:s,paymentId:d,comboTitle:l,appBaseUrl:c,shippingData:p}){let f=a||e.includes("agenda_digital"),u=e.includes("agenda_fisica"),g=new Date().toLocaleDateString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"}),m=n||"Sin tel\xe9fono";if(f){let n=process.env.AGENDA_DIGITAL_PDF_URL||`${c}/agenda/Agenda%20agro%202027.pdf`;try{await (0,t.M6)({email:i,fullName:o,comboTitle:l,pdfUrl:n})}catch(e){console.warn("[AGENDA_DIGITAL_EMAIL_WARN]",e)}try{await r.p.from("pedidos_digital").upsert({id:`COMBO-DIG-${d}`,fecha:g,nombre:o,email:i,tel:m,cuotas:"Combo Promocional",monto:a&&!e.includes("agenda_digital")?0:s,estado_pago:"Confirmado",enviado:!0,fecha_envio:new Date().toISOString(),enviado_por:"Sistema Autom\xe1tico (Combo)",origen:a&&!e.includes("agenda_digital")?"combo_regalo":"combo_promocional"},{onConflict:"id"})}catch(e){console.warn("[PEDIDOS_DIGITAL_INSERT_WARN]",e)}}if(u)try{await r.p.from("pedidos_fisica").upsert({id:`COMBO-FIS-${d}`,fecha:g,nombre:o,dni:p?.dni?.trim()||"A confirmar",tel:m,email:i,direccion:p?.direccion?.trim()||"A confirmar",ciudad:p?.ciudad?.trim()||"A confirmar",provincia:p?.provincia?.trim()||"A confirmar",cp:p?.cp?.trim()||"0000",notas:`Adquirida mediante combo: ${l}`,cuotas:"Combo Promocional",monto:s,estado_pago:"Confirmado",estado_despacho:"Pendiente",origen:"combo_promocional"},{onConflict:"id"})}catch(e){console.warn("[PEDIDOS_FISICA_INSERT_WARN]",e)}}},19983:(e,a,o)=>{o.d(a,{VX:()=>i,Yo:()=>t});let r=new Set([{id:"agenda_digital",title:"Agenda AGRO 2027 — Edici\xf3n Digital",shortLabel:"Agenda AGRO 2027 Digital",description:"Versi\xf3n digital interactiva en PDF enviada autom\xe1ticamente a tu email."},{id:"agenda_fisica",title:"Agenda AGRO 2027 — Edici\xf3n F\xedsica Impresa",shortLabel:"Agenda AGRO 2027 F\xedsica Impresa",description:"Ejemplar f\xedsico impreso con env\xedo a domicilio en todo el pa\xeds."}].map(e=>e.id));function t(e){if(!Array.isArray(e))return[];let a=new Set;for(let o of e){let e=String(o||"").trim();r.has(e)&&a.add(e)}return Array.from(a)}function i(e){if(!Array.isArray(e))return{courseIds:[],agendaIds:[],allIds:[]};let a=[],o=[],t=new Set;for(let i of e){let e=String(i||"").trim();!(!e||t.has(e))&&((t.add(e),r.has(e))?o.push(e):a.push(e))}return{courseIds:a,agendaIds:o,allIds:[...a,...o]}}},41629:(e,a,o)=>{o.d(a,{DM:()=>w,TR:()=>x,X:()=>h,aJ:()=>C,bV:()=>f,invalidateMercadoPagoSettings:()=>u,ji:()=>A,mW:()=>k,te:()=>s,vQ:()=>P,xF:()=>E,yv:()=>b});var r=o(84770),t=o.n(r),i=o(36994),n=o(18316);class s extends Error{constructor(e,a="MP_NOT_CONFIGURED"){super(e),this.name="MercadoPagoConfigError",this.code=a}}let d=["tu_access_token","tu-access-token","placeholder","0000000000000000","changeme","your_access_token","reemplazar"];function l(e){if(!e)return!0;let a=e.trim();if(a.length<20)return!0;let o=a.toLowerCase();return d.some(e=>o.includes(e))}let c=null,p=0;async function f(e={}){if(!0!==e.force&&c&&Date.now()-p<3e4)return c;try{let{data:e,error:a}=await n.p.from("site_settings").select("key, value").in("key",["mp_public_key","mp_access_token","mp_webhook_secret"]);if(a)throw a;let o={};(e||[]).forEach(e=>{e?.key&&(o[e.key]=e.value)}),c={publicKey:(o.mp_public_key||"").trim()||null,accessToken:(o.mp_access_token||"").trim()||null,webhookSecret:(o.mp_webhook_secret||"").trim()||null}}catch(e){c||(c={publicKey:null,accessToken:null,webhookSecret:null}),e?.code!=="PGRST205"&&console.warn("[MP_SETTINGS] No se pudieron leer las credenciales de site_settings:",e?.message||e)}return p=Date.now(),c}function u(){p=0}function g(){let e=c?.accessToken;return e&&!l(e)?e:(process.env.MP_ACCESS_TOKEN||"").trim()}function m(){for(let e of[c?.publicKey,process.env.NEXT_PUBLIC_MP_PUBLIC_KEY,process.env.MP_PUBLIC_KEY]){let a=(e||"").trim();if(a&&!l(a))return a}return null}function x(e){let a=(e||"").trim();if(a.length<20||/placeholder|cambiar|reemplazar|tu_|changeme/i.test(a))return!1;let o=a.toUpperCase();return o.startsWith("TEST-")||o.startsWith("APP_USR-")||o.startsWith("APP-USR-")}function b(){for(let e of[c?.webhookSecret,process.env.MP_WEBHOOK_SECRET]){let a=(e||"").trim();if(!a)continue;let o=a.toLowerCase();if(!(o.includes("tu_webhook_secret")||o.includes("tu-webhook-secret")||o.includes("placeholder")))return a}return null}function h(){let e=g(),a=l(e),o=!!(e&&!a),r=function(e){if(!e||l(e))return"unconfigured";let a=e.trim().toUpperCase();return a.startsWith("APP_USR-")||a.startsWith("APP-USR-")?"production":a.startsWith("TEST-")?"sandbox":"unknown"}(e),t="production"===r,i="sandbox"===r,n=!!m(),s=!!b(),d=m(),c="No configurada";d&&(c=d.length>14?`${d.slice(0,9)}••••${d.slice(-4)}`:"••••");let p="Sin configurar";o?p=t?"Modo Producci\xf3n (APP_USR)":i?"Modo Prueba / Sandbox (TEST)":"Configurado (Prefijo no est\xe1ndar)":e&&(p="Token de plantilla / Placeholder (No v\xe1lido)");let f="No configurado";return o?f=t?"APP_USR-••••":i?"TEST-••••":"Configurado (••••)":e&&(f="Placeholder"),{configured:o,mode:r,isSandbox:i,isLive:t,isPlaceholder:a,hasPublicKey:n,publicKeyPreview:c,hasWebhookSecret:s,status:p,tokenPreview:f}}function _(e){if(!e)return null;let a=e.trim();if(!a)return null;try{let e=new URL(a);if("http:"!==e.protocol&&"https:"!==e.protocol)return null;return e.origin}catch{return null}}function v(e){if(!e)return!1;try{let a=new URL(e.trim());if("https:"!==a.protocol)return!1;let o=a.hostname.toLowerCase();if("localhost"===o||"127.0.0.1"===o||"::1"===o||"[::1]"===o||"0.0.0.0"===o||o.endsWith(".local"))return!1;return!0}catch{return!1}}function y(e){try{let a=new URL(e).hostname.toLowerCase();return"localhost"===a||"127.0.0.1"===a||"::1"===a||"[::1]"===a||"0.0.0.0"===a}catch{return!0}}function A(e){let a=_("http://localhost:3000");if(a)return{appUrl:a,hasAppUrl:!0,isLocalhost:y(a),isPublicHttps:v(a),source:"NEXT_PUBLIC_APP_URL"};if(e){let a=e.headers.get("x-forwarded-host"),o=e.headers.get("x-forwarded-proto")||"https";if(a){let e=_(`${o}://${a}`);if(e)return{appUrl:e,hasAppUrl:!1,isLocalhost:y(e),isPublicHttps:v(e),source:"request_origin"}}let r=_(e.url);if(r)return{appUrl:r,hasAppUrl:!1,isLocalhost:y(r),isPublicHttps:v(r),source:"request_origin"}}return{appUrl:"http://localhost:3000",hasAppUrl:!1,isLocalhost:!0,isPublicHttps:!1,source:"fallback_localhost"}}function E(e){return A(e).appUrl}function k(e,a){let o=_(e)||"http://localhost:3000",r=new URL("/checkout/success",o);a?.slug&&r.searchParams.set("slug",a.slug.slice(0,120)),a?.title&&r.searchParams.set("title",a.title.slice(0,80)),a?.buyerName&&r.searchParams.set("buyer_name",a.buyerName.slice(0,60));let t=new URL("/checkout/pending",o),i=new URL("/checkout/failure",o);return{success:r.toString(),pending:t.toString(),failure:i.toString()}}function w(e){let a={buyer_email:e.buyer_email};e.user_id&&(a.user_id=e.user_id),e.course_id&&(a.course_id=e.course_id),e.combo_id&&(a.combo_id=e.combo_id),e.coupon_id&&(a.coupon_id=e.coupon_id);let o=JSON.stringify(a);if(o.length<=256)return o;let r={};return e.course_id&&(r.course_id=e.course_id),e.combo_id&&(r.combo_id=e.combo_id),e.coupon_id&&(r.coupon_id=e.coupon_id),e.user_id&&(r.user_id=e.user_id),JSON.stringify(r).slice(0,256)}let R=null,S="";function C(){let e=g();if(!e||l(e))throw new s("Mercado Pago no est\xe1 configurado: falta definir un Access Token v\xe1lido (TEST-... o APP_USR-...) en Configuraci\xf3n Global › Pagos (Mercado Pago) o en la variable MP_ACCESS_TOKEN del servidor.","MP_NOT_CONFIGURED");return R&&S===e||(R=new i.f7({accessToken:e,options:{timeout:1e4}}),S=e),R}function P(e){let a=void 0!==e.secret?e.secret:b();if(!a)return{valid:!0,skipped:!0,reason:"webhook_secret_not_configured"};if(!e.xSignature)return{valid:!1,skipped:!1,reason:"missing_x_signature_header"};let o="",r="";for(let a of e.xSignature.split(",")){let[e,...t]=a.split("="),i=e?.trim().toLowerCase(),n=t.join("=").trim();"ts"===i&&(o=n),"v1"===i&&(r=n.toLowerCase())}if(!o||!r||!/^[0-9a-f]+$/i.test(r))return{valid:!1,skipped:!1,reason:"malformed_x_signature_header"};let i=Math.floor(Date.now()/1e3),n=Number(o);if(isNaN(n)||n<0)return{valid:!1,skipped:!1,reason:"invalid_timestamp"};if(Math.abs(i-n)>300)return{valid:!1,skipped:!1,reason:"timestamp_out_of_window_replay_attack"};let s=[];e.dataId&&""!==e.dataId.trim()&&s.push(`id:${e.dataId.trim().toLowerCase()};`),e.xRequestId&&""!==e.xRequestId.trim()&&s.push(`request-id:${e.xRequestId.trim()};`),s.push(`ts:${o};`);let d=s.join(""),l=t().createHmac("sha256",a).update(d).digest("hex").toLowerCase(),c=Buffer.from(r,"utf8"),p=Buffer.from(l,"utf8");if(c.length!==p.length)return{valid:!1,skipped:!1,reason:"signature_length_mismatch"};let f=t().timingSafeEqual(c,p);return{valid:f,skipped:!1,reason:f?void 0:"signature_mismatch"}}new i.f7({accessToken:"PLACEHOLDER_TOKEN_NO_CONFIGURADO",options:{timeout:1e4}})},64450:(e,a,o)=>{o.d(a,{KI:()=>d,M6:()=>p,jC:()=>c,ne:()=>l});var r=o(82591),t=o(18316);let i=process.env.RESEND_API_KEY||"re_placeholder_key",n=process.env.RESEND_FROM_EMAIL||"Academia Click Agro <notificaciones@academiaclickagro.com.ar>";async function s(){let e=process.env.RESEND_API_KEY||"",a=process.env.RESEND_FROM_EMAIL||n;try{let{data:o}=await t.p.from("site_settings").select("key, value").in("key",["resend_api_key","resend_from_email"]);if(o&&o.length>0){let r=o.find(e=>"resend_api_key"===e.key),t=o.find(e=>"resend_from_email"===e.key);r?.value&&""!==r.value.trim()&&(e=r.value.trim()),t?.value&&""!==t.value.trim()&&(a=t.value.trim())}}catch(e){console.warn("[RESEND_CONFIG] No se pudo leer site_settings, utilizando variables de entorno:",e)}let o=e||i;return{apiKey:o,fromEmail:a,client:new r.R(o)}}async function d({email:e,fullName:a,courseOrComboTitle:o,classroomUrl:r,temporaryPassword:t}){try{let{client:i,fromEmail:n}=await s(),d=`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
          .header { background: #13462f; padding: 32px 24px; text-align: center; color: #ffffff; }
          .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
          .header p { margin: 6px 0 0 0; font-size: 13px; color: #a7f3d0; text-transform: uppercase; letter-spacing: 1px; }
          .body { padding: 32px 24px; }
          .highlight { background: #f0fdf4; border-left: 4px solid #28a76b; padding: 16px; border-radius: 8px; margin: 20px 0; }
          .btn { display: inline-block; background-color: #28a76b; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 28px; border-radius: 10px; text-decoration: none; text-align: center; margin: 20px 0; }
          .credentials { background: #f1f5f9; padding: 16px; border-radius: 8px; font-size: 13px; margin: 20px 0; }
          .footer { background: #f8fafc; padding: 20px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>ACADEMIA CLICK AGRO</h1>
            <p>Confirmaci\xf3n de Inscripci\xf3n Oficial</p>
          </div>
          <div class="body">
            <h2>\xa1Hola, ${a}! 👋</h2>
            <p>Tu pago ha sido procesado con \xe9xito y tu matr\xedcula ya se encuentra activa.</p>
            
            <div class="highlight">
              <strong style="color: #166534; font-size: 16px;">Programa Adquirido:</strong>
              <p style="margin: 4px 0 0 0; font-size: 15px; font-weight: 600; color: #0f172a;">${o}</p>
            </div>

            ${t?`
              <div class="credentials">
                <strong>Tus datos de acceso a la plataforma:</strong><br>
                • <b>Email:</b> ${e}<br>
                • <b>Contrase\xf1a temporal:</b> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${t}</code><br>
                <small style="color: #64748b; display: block; margin-top: 6px;">(Te recomendamos cambiarla en tu primer ingreso desde tu perfil).</small>
              </div>
            `:`
              <p>Puedes acceder de inmediato con tus credenciales habituales.</p>
            `}

            <div style="text-align: center;">
              <a href="${r}" class="btn">Ingresar al Aula Virtual</a>
            </div>

            <p style="font-size: 13px; color: #64748b;">
              Si tienes alguna consulta t\xe9cnica o inconveniente para entrar, responde a este correo y nuestro equipo de soporte te asistir\xe1.
            </p>
          </div>
          <div class="footer">
            \xa9 ${new Date().getFullYear()} Academia Click Agro. Todos los derechos reservados.
          </div>
        </div>
      </body>
      </html>
    `,l=await i.emails.send({from:n,to:e,subject:`\xa1Bienvenido a Click Agro! Acceso a "${o}"`,html:d});return console.log(`[RESEND] Email de bienvenida enviado a ${e}. ID: ${l.data?.id}`),l}catch(e){return console.error("[RESEND_WELCOME_ERROR]",e),null}}async function l({teacherEmail:e=process.env.ADMIN_ALERT_EMAIL||"profesores@clickagro.com.ar",studentName:a,courseTitle:o,lessonTitle:r,questionContent:t,adminUrl:i}){try{let{client:n,fromEmail:d}=await s(),l=`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; }
          .header { background: #0f172a; padding: 24px; text-align: center; color: #ffffff; }
          .badge { background: #fef3c7; color: #92400e; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; }
          .body { padding: 28px 24px; }
          .quote { background: #f8fafc; border-left: 4px solid #3b82f6; padding: 14px 16px; border-radius: 6px; font-style: italic; color: #334155; margin: 16px 0; }
          .btn { display: inline-block; background-color: #28a76b; color: #ffffff !important; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 8px; text-decoration: none; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <span class="badge">Nueva Consulta en el Aula</span>
            <h2 style="margin: 10px 0 0 0; color: #ffffff;">Academia Click Agro</h2>
          </div>
          <div class="body">
            <p>El estudiante <b>${a}</b> ha realizado una pregunta en:</p>
            <p style="margin: 4px 0;">📚 <b>Curso:</b> ${o}</p>
            ${r?`<p style="margin: 4px 0;">🎬 <b>Lecci\xf3n:</b> ${r}</p>`:""}

            <div class="quote">
              "${t}"
            </div>

            <div style="text-align: center; margin-top: 24px;">
              <a href="${i}" class="btn">Responder en el Panel Docente</a>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,c=await n.emails.send({from:d,to:e,subject:`[Consulta Docente] ${a} pregunt\xf3 en "${o}"`,html:l});return console.log(`[RESEND] Notificaci\xf3n enviada al docente (${e}). ID: ${c.data?.id}`),c}catch(e){return console.error("[RESEND_QUESTION_ALERT_ERROR]",e),null}}async function c({recipientEmail:e,customApiKey:a,customFromEmail:o}){let{apiKey:t,fromEmail:i}=await s(),n=a&&""!==a.trim()?a.trim():t,d=o&&""!==o.trim()?o.trim():i;if(!n||n.includes("placeholder")||n.length<10)throw Error("La API Key de Resend no est\xe1 configurada o es inv\xe1lida.");let l=new r.R(n),c=`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
        .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; }
        .header { background: #13462f; padding: 28px 24px; text-align: center; color: #ffffff; }
        .body { padding: 32px 24px; }
        .badge { display: inline-block; background-color: #dcfce7; color: #15803d; font-size: 11px; font-weight: 700; padding: 6px 14px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 12px; }
        .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; font-size: 13px; line-height: 1.6; margin: 20px 0; }
        .footer { background: #f8fafc; padding: 16px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2 style="margin: 0; font-size: 20px;">ACADEMIA CLICK AGRO</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #a7f3d0; text-transform: uppercase;">Diagn\xf3stico de Conectividad</p>
        </div>
        <div class="body">
          <span class="badge">✓ Prueba de Conexi\xf3n Exitosa</span>
          <h3 style="margin: 0 0 8px 0; color: #0f172a;">\xa1Tu integraci\xf3n con Resend est\xe1 funcionando!</h3>
          <p style="font-size: 14px; color: #475569; margin: 0 0 16px 0;">
            Este es un correo de prueba enviado desde el <strong>Panel Administrativo de Configuraci\xf3n Global</strong> de Academia Click Agro.
          </p>

          <div class="box">
            <strong>Detalles del Env\xedo:</strong><br>
            • <b>Remitente utilizado:</b> ${d}<br>
            • <b>Destinatario verificado:</b> ${e}<br>
            • <b>Fecha y hora:</b> ${new Date().toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"})} (Hora Argentina)<br>
            • <b>Estado:</b> Credencial de Resend autenticada con \xe9xito.
          </div>

          <p style="font-size: 13px; color: #64748b; margin: 0;">
            A partir de ahora, las confirmaciones de matr\xedcula, accesos autom\xe1ticos y alertas a docentes se despachar\xe1n a trav\xe9s de esta configuraci\xf3n.
          </p>
        </div>
        <div class="footer">
          Academia Click Agro • Panel de Administraci\xf3n Central
        </div>
      </div>
    </body>
    </html>
  `;return await l.emails.send({from:d,to:e,subject:"✓ [Prueba de Conexi\xf3n] Integraci\xf3n de Resend Activa - Academia Click Agro",html:c})}async function p({email:e,fullName:a,comboTitle:o,pdfUrl:r}){try{let{client:t,fromEmail:i}=await s(),n=`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 10px -2px rgba(0,0,0,0.06); }
          .header { background: linear-gradient(135deg, #13462f 0%, #166534 100%); padding: 30px 24px; text-align: center; color: #ffffff; }
          .header h1 { margin: 0; font-size: 22px; font-weight: 800; }
          .header p { margin: 6px 0 0 0; font-size: 12px; color: #bef264; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
          .body { padding: 28px 24px; }
          .gift-box { background: #f0fdf4; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin: 18px 0; }
          .btn { display: inline-block; background-color: #166534; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 26px; border-radius: 10px; text-decoration: none; text-align: center; margin: 16px 0; }
          .steps { background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 10px; font-size: 13px; color: #475569; margin-top: 16px; }
          .footer { background: #f8fafc; padding: 18px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>AGENDA AGRO 2027 \xb7 EDICI\xd3N DIGITAL</h1>
            <p>Beneficio Sin Cargo por tu Compra de Combo</p>
          </div>
          <div class="body">
            <h2 style="margin-top: 0;">\xa1Hola, ${a}!</h2>
            <p>Por haber adquirido el combo <strong>${o}</strong>, incluimos <strong>sin cargo</strong> tu ejemplar de la <strong>Agenda Agro 2027 (Edici\xf3n Digital Interactiva)</strong>.</p>

            <div class="gift-box">
              <strong style="color: #166534;">Archivo oficial: Agenda agro 2027.pdf (Edici\xf3n Interactiva)</strong><br>
              <span style="font-size: 13px; color: #334155;">Ya pod\xe9s descargarla y utilizarla en tu tablet, notebook o tel\xe9fono sin costo adicional.</span>
            </div>

            <div style="text-align: center;">
              <a href="${r}" class="btn">Descargar Agenda AGRO 2027 (PDF)</a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
              Si el bot\xf3n no abre autom\xe1ticamente, copi\xe1 y peg\xe1 este enlace en tu navegador:<br>
              <a href="${r}" style="color: #166534;">${r}</a>
            </p>

            <div class="steps">
              <strong>Instructivo r\xe1pido de uso:</strong><br>
              1. Descarg\xe1 el PDF en tu dispositivo (iPad, Samsung Galaxy Tab, PC o celular).<br>
              2. Abrilo en tu app favorita de notas o PDF (Goodnotes, Samsung Notes, Notability, Acrobat Reader).<br>
              3. Us\xe1 las solapas e hiperv\xednculos interactivos para llevar el control de lluvias, campa\xf1as agr\xedcolas, hacienda y tareas.
            </div>
          </div>
          <div class="footer">
            Academia Click Agro Argentina • Agenda AGRO 2027 Digital
          </div>
        </div>
      </body>
      </html>
    `,d=await t.emails.send({from:i,to:e,subject:"Tu Agenda AGRO 2027 Digital de regalo ya est\xe1 lista \xb7 Academia Click Agro",html:n});return{success:!0,data:d}}catch(e){return console.error("[RESEND_AGENDA_GIFT_EMAIL_ERROR]",e),{success:!1,error:e}}}new r.R(i)},18316:(e,a,o)=>{o.d(a,{p:()=>i});var r=o(47495);let t=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"service-role-key-placeholder-for-build",i=(0,r.eI)("https://kigeuajghtzzzyfkljrs.supabase.co",t,{auth:{autoRefreshToken:!1,persistSession:!1},global:{fetch:(e,a={})=>fetch(e,{...a,cache:"no-store"})}})}};