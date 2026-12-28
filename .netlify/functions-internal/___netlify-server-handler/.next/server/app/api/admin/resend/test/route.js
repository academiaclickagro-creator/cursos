"use strict";(()=>{var e={};e.id=3855,e.ids=[3855],e.modules={20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},80498:(e,a,r)=>{r.r(a),r.d(a,{originalPathname:()=>m,patchFetch:()=>b,requestAsyncStorage:()=>g,routeModule:()=>f,serverHooks:()=>u,staticGenerationAsyncStorage:()=>x});var o={};r.r(o),r.d(o,{POST:()=>p,dynamic:()=>l});var t=r(49303),n=r(88716),i=r(60670),s=r(87070),d=r(64450),c=r(36214);let l="force-dynamic";async function p(e){let a=await (0,c.kF)(e);if(!a.ok)return a.response;try{let{recipientEmail:a,apiKey:r,fromEmail:o}=await e.json(),t=a||"admin@clickagro.com.ar",n=await (0,d.jC)({recipientEmail:t,customApiKey:r,customFromEmail:o});if(n?.error)return s.NextResponse.json({success:!1,error:`Error reportado por la API de Resend: ${n.error.message||JSON.stringify(n.error)}`},{status:400});return s.NextResponse.json({success:!0,message:`\xa1Correo de prueba enviado con \xe9xito a ${t}!`,data:n?.data})}catch(e){return console.error("Error al probar conexi\xf3n con Resend:",e),s.NextResponse.json({success:!1,error:e?.message||"Error al conectar con los servidores de Resend"},{status:500})}}let f=new t.AppRouteRouteModule({definition:{kind:n.x.APP_ROUTE,page:"/api/admin/resend/test/route",pathname:"/api/admin/resend/test",filename:"route",bundlePath:"app/api/admin/resend/test/route"},resolvedPagePath:"D:\\clickagro\\src\\app\\api\\admin\\resend\\test\\route.ts",nextConfigOutput:"standalone",userland:o}),{requestAsyncStorage:g,staticGenerationAsyncStorage:x,serverHooks:u}=f,m="/api/admin/resend/test/route";function b(){return(0,i.patchFetch)({serverHooks:u,staticGenerationAsyncStorage:x})}},18485:(e,a,r)=>{r.d(a,{B:()=>t});let o=["academiaclickagro@gmail.com","matiasvidal11972@gmail.com","info@clickagro.com"];function t(e){return!!e&&o.includes(e.trim().toLowerCase())}},64450:(e,a,r)=>{r.d(a,{KI:()=>d,M6:()=>p,jC:()=>l,ne:()=>c});var o=r(82591),t=r(18316);let n=process.env.RESEND_API_KEY||"re_placeholder_key",i=process.env.RESEND_FROM_EMAIL||"Academia Click Agro <notificaciones@academiaclickagro.com.ar>";async function s(){let e=process.env.RESEND_API_KEY||"",a=process.env.RESEND_FROM_EMAIL||i;try{let{data:r}=await t.p.from("site_settings").select("key, value").in("key",["resend_api_key","resend_from_email"]);if(r&&r.length>0){let o=r.find(e=>"resend_api_key"===e.key),t=r.find(e=>"resend_from_email"===e.key);o?.value&&""!==o.value.trim()&&(e=o.value.trim()),t?.value&&""!==t.value.trim()&&(a=t.value.trim())}}catch(e){console.warn("[RESEND_CONFIG] No se pudo leer site_settings, utilizando variables de entorno:",e)}let r=e||n;return{apiKey:r,fromEmail:a,client:new o.R(r)}}async function d({email:e,fullName:a,courseOrComboTitle:r,classroomUrl:o,temporaryPassword:t}){try{let{client:n,fromEmail:i}=await s(),d=`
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
              <p style="margin: 4px 0 0 0; font-size: 15px; font-weight: 600; color: #0f172a;">${r}</p>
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
              <a href="${o}" class="btn">Ingresar al Aula Virtual</a>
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
    `,c=await n.emails.send({from:i,to:e,subject:`\xa1Bienvenido a Click Agro! Acceso a "${r}"`,html:d});return console.log(`[RESEND] Email de bienvenida enviado a ${e}. ID: ${c.data?.id}`),c}catch(e){return console.error("[RESEND_WELCOME_ERROR]",e),null}}async function c({teacherEmail:e=process.env.ADMIN_ALERT_EMAIL||"profesores@clickagro.com.ar",studentName:a,courseTitle:r,lessonTitle:o,questionContent:t,adminUrl:n}){try{let{client:i,fromEmail:d}=await s(),c=`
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
            <p style="margin: 4px 0;">📚 <b>Curso:</b> ${r}</p>
            ${o?`<p style="margin: 4px 0;">🎬 <b>Lecci\xf3n:</b> ${o}</p>`:""}

            <div class="quote">
              "${t}"
            </div>

            <div style="text-align: center; margin-top: 24px;">
              <a href="${n}" class="btn">Responder en el Panel Docente</a>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,l=await i.emails.send({from:d,to:e,subject:`[Consulta Docente] ${a} pregunt\xf3 en "${r}"`,html:c});return console.log(`[RESEND] Notificaci\xf3n enviada al docente (${e}). ID: ${l.data?.id}`),l}catch(e){return console.error("[RESEND_QUESTION_ALERT_ERROR]",e),null}}async function l({recipientEmail:e,customApiKey:a,customFromEmail:r}){let{apiKey:t,fromEmail:n}=await s(),i=a&&""!==a.trim()?a.trim():t,d=r&&""!==r.trim()?r.trim():n;if(!i||i.includes("placeholder")||i.length<10)throw Error("La API Key de Resend no est\xe1 configurada o es inv\xe1lida.");let c=new o.R(i),l=`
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
  `;return await c.emails.send({from:d,to:e,subject:"✓ [Prueba de Conexi\xf3n] Integraci\xf3n de Resend Activa - Academia Click Agro",html:l})}async function p({email:e,fullName:a,comboTitle:r,pdfUrl:o}){try{let{client:t,fromEmail:n}=await s(),i=`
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
            <p>Por haber adquirido el combo <strong>${r}</strong>, incluimos <strong>sin cargo</strong> tu ejemplar de la <strong>Agenda Agro 2027 (Edici\xf3n Digital Interactiva)</strong>.</p>

            <div class="gift-box">
              <strong style="color: #166534;">Archivo oficial: Agenda agro 2027.pdf (Edici\xf3n Interactiva)</strong><br>
              <span style="font-size: 13px; color: #334155;">Ya pod\xe9s descargarla y utilizarla en tu tablet, notebook o tel\xe9fono sin costo adicional.</span>
            </div>

            <div style="text-align: center;">
              <a href="${o}" class="btn">Descargar Agenda AGRO 2027 (PDF)</a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
              Si el bot\xf3n no abre autom\xe1ticamente, copi\xe1 y peg\xe1 este enlace en tu navegador:<br>
              <a href="${o}" style="color: #166534;">${o}</a>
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
    `,d=await t.emails.send({from:n,to:e,subject:"Tu Agenda AGRO 2027 Digital de regalo ya est\xe1 lista \xb7 Academia Click Agro",html:i});return{success:!0,data:d}}catch(e){return console.error("[RESEND_AGENDA_GIFT_EMAIL_ERROR]",e),{success:!1,error:e}}}new o.R(n)},36214:(e,a,r)=>{r.d(a,{cH:()=>c,kF:()=>d,mk:()=>s});var o=r(87070),t=r(18316),n=r(18485);function i(e){let a=e.headers.get("authorization")||e.headers.get("Authorization");if(!a||!a.startsWith("Bearer "))return null;let r=a.slice(7).trim();return r.length>0?r:null}async function s(e){let a=i(e);if(!a)return{ok:!1,response:o.NextResponse.json({success:!1,error:"No autenticado. Falta token de autorizaci\xf3n."},{status:401})};let{data:r,error:s}=await t.p.auth.getUser(a);if(s||!r?.user)return{ok:!1,response:o.NextResponse.json({success:!1,error:"Sesi\xf3n inv\xe1lida o expirada."},{status:401})};let d=r.user,{data:c}=await t.p.from("profiles").select("role").eq("id",d.id).maybeSingle(),l=(0,n.B)(d.email),p=l?"admin":c?.role||"student";return{ok:!0,context:{user:d,role:p,isAdmin:"admin"===p||l,isTeacher:"teacher"===p}}}async function d(e,a={}){let r=await s(e);return r.ok?r.context.isAdmin||!0===a.allowTeacher&&r.context.isTeacher?r:{ok:!1,response:o.NextResponse.json({success:!1,error:"Acceso denegado. Se requieren permisos de administrador."},{status:403})}:r}async function c(e){let a=i(e);if(!a)return null;let{data:r,error:o}=await t.p.auth.getUser(a);if(o||!r?.user)return null;let s=r.user,{data:d}=await t.p.from("profiles").select("role").eq("id",s.id).maybeSingle(),c=(0,n.B)(s.email),l=c?"admin":d?.role||"student";return{user:s,role:l,isAdmin:"admin"===l||c,isTeacher:"teacher"===l}}},18316:(e,a,r)=>{r.d(a,{p:()=>n});var o=r(47495);let t=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"service-role-key-placeholder-for-build",n=(0,o.eI)("https://kigeuajghtzzzyfkljrs.supabase.co",t,{auth:{autoRefreshToken:!1,persistSession:!1},global:{fetch:(e,a={})=>fetch(e,{...a,cache:"no-store"})}})}};var a=require("../../../../../webpack-runtime.js");a.C(e);var r=e=>a(a.s=e),o=a.X(0,[9276,346,2591],()=>r(80498));module.exports=o})();