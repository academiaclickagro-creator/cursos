"use strict";(()=>{var e={};e.id=34,e.ids=[34],e.modules={20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},86099:(e,a,o)=>{o.r(a),o.d(a,{originalPathname:()=>u,patchFetch:()=>b,requestAsyncStorage:()=>f,routeModule:()=>p,serverHooks:()=>x,staticGenerationAsyncStorage:()=>g});var r={};o.r(r),o.d(r,{POST:()=>c});var t=o(49303),i=o(88716),n=o(60670),s=o(87070),d=o(18316),l=o(64450);async function c(e){try{let{lesson_id:a,question:o,user_name:r}=await e.json();if(!a||!o)return s.NextResponse.json({error:"Faltan par\xe1metros requeridos"},{status:400});let{data:t}=await d.p.from("lessons").select("id, title, course_id, courses(id, title)").eq("id",a).maybeSingle(),i=t?.courses?.title||"Curso Click Agro",n=t?.title||"Lecci\xf3n",c=process.env.ADMIN_ALERT_EMAIL||"profesores@clickagro.com.ar";try{let{data:e}=await d.p.from("site_settings").select("value").eq("key","teacher_alert_email").maybeSingle();e?.value&&(c=e.value)}catch(e){console.warn("No se pudo consultar teacher_alert_email de site_settings, usando fallback:",e)}return await (0,l.ne)({teacherEmail:c,studentName:r||"Alumno",courseTitle:i,lessonTitle:n,questionContent:o,adminUrl:"http://localhost:3000/admin/preguntas"}),s.NextResponse.json({success:!0,message:"Alerta enviada al docente con \xe9xito"})}catch(e){return console.error("[NOTIFY_QUESTION_ERROR]",e),s.NextResponse.json({error:"Error al procesar notificaci\xf3n",details:e?.message},{status:500})}}let p=new t.AppRouteRouteModule({definition:{kind:i.x.APP_ROUTE,page:"/api/notifications/question/route",pathname:"/api/notifications/question",filename:"route",bundlePath:"app/api/notifications/question/route"},resolvedPagePath:"D:\\clickagro\\src\\app\\api\\notifications\\question\\route.ts",nextConfigOutput:"standalone",userland:r}),{requestAsyncStorage:f,staticGenerationAsyncStorage:g,serverHooks:x}=p,u="/api/notifications/question/route";function b(){return(0,n.patchFetch)({serverHooks:x,staticGenerationAsyncStorage:g})}},64450:(e,a,o)=>{o.d(a,{KI:()=>d,M6:()=>p,jC:()=>c,ne:()=>l});var r=o(82591),t=o(18316);let i=process.env.RESEND_API_KEY||"re_placeholder_key",n=process.env.RESEND_FROM_EMAIL||"Academia Click Agro <notificaciones@academiaclickagro.com.ar>";async function s(){let e=process.env.RESEND_API_KEY||"",a=process.env.RESEND_FROM_EMAIL||n;try{let{data:o}=await t.p.from("site_settings").select("key, value").in("key",["resend_api_key","resend_from_email"]);if(o&&o.length>0){let r=o.find(e=>"resend_api_key"===e.key),t=o.find(e=>"resend_from_email"===e.key);r?.value&&""!==r.value.trim()&&(e=r.value.trim()),t?.value&&""!==t.value.trim()&&(a=t.value.trim())}}catch(e){console.warn("[RESEND_CONFIG] No se pudo leer site_settings, utilizando variables de entorno:",e)}let o=e||i;return{apiKey:o,fromEmail:a,client:new r.R(o)}}async function d({email:e,fullName:a,courseOrComboTitle:o,classroomUrl:r,temporaryPassword:t}){try{let{client:i,fromEmail:n}=await s(),d=`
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
    `,d=await t.emails.send({from:i,to:e,subject:"Tu Agenda AGRO 2027 Digital de regalo ya est\xe1 lista \xb7 Academia Click Agro",html:n});return{success:!0,data:d}}catch(e){return console.error("[RESEND_AGENDA_GIFT_EMAIL_ERROR]",e),{success:!1,error:e}}}new r.R(i)},18316:(e,a,o)=>{o.d(a,{p:()=>i});var r=o(47495);let t=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"service-role-key-placeholder-for-build",i=(0,r.eI)("https://kigeuajghtzzzyfkljrs.supabase.co",t,{auth:{autoRefreshToken:!1,persistSession:!1},global:{fetch:(e,a={})=>fetch(e,{...a,cache:"no-store"})}})}};var a=require("../../../../webpack-runtime.js");a.C(e);var o=e=>a(a.s=e),r=a.X(0,[9276,346,2591],()=>o(86099));module.exports=r})();