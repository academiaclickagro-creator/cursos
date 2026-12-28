"use strict";(()=>{var e={};e.id=2013,e.ids=[2013],e.modules={20399:e=>{e.exports=require("next/dist/compiled/next-server/app-page.runtime.prod.js")},30517:e=>{e.exports=require("next/dist/compiled/next-server/app-route.runtime.prod.js")},82987:(e,a,r)=>{r.r(a),r.d(a,{originalPathname:()=>v,patchFetch:()=>y,requestAsyncStorage:()=>m,routeModule:()=>x,serverHooks:()=>h,staticGenerationAsyncStorage:()=>b});var t={};r.r(t),r.d(t,{DELETE:()=>g,GET:()=>f,POST:()=>u,dynamic:()=>p});var o=r(49303),n=r(88716),i=r(60670),s=r(87070),d=r(18316),l=r(64450),c=r(36214);let p="force-dynamic";async function f(e){try{let{searchParams:a}=new URL(e.url),r=a.get("lesson_id");if(!r)return s.NextResponse.json({error:"Falta lesson_id"},{status:400});let{data:t,error:o}=await d.p.from("comments").select("id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)").eq("lesson_id",r).is("parent_id",null).order("created_at",{ascending:!1});if(o)return console.error("[API_COMMENTS_GET_MAIN_ERROR]",o),s.NextResponse.json({error:o.message},{status:500});let{data:n,error:i}=await d.p.from("comments").select("id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)").eq("lesson_id",r).not("parent_id","is",null).order("created_at",{ascending:!0});i&&console.error("[API_COMMENTS_GET_REPLIES_ERROR]",i);let l=(t||[]).map(e=>({...e,replies:(n||[]).filter(a=>a.parent_id===e.id)}));return s.NextResponse.json({success:!0,comments:l})}catch(e){return console.error("[API_COMMENTS_GET_EXCEPTION]",e),s.NextResponse.json({error:e.message||"Error al obtener consultas"},{status:500})}}async function u(e){let a=await (0,c.mk)(e);if(!a.ok)return a.response;try{let{lesson_id:r,content:t,parent_id:o=null}=await e.json(),n=a.context.user.id;if(!r||!t||!t.trim())return s.NextResponse.json({error:"Faltan par\xe1metros requeridos (lesson_id, content)"},{status:400});let i={lesson_id:r,user_id:n,content:t.trim(),parent_id:o||null,created_at:new Date().toISOString()},{data:c,error:p}=await d.p.from("comments").insert(i).select("id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)").single();if(p)return console.error("[API_COMMENTS_POST_ERROR]",p),s.NextResponse.json({error:p.message},{status:500});if(!o)try{let{data:e}=await d.p.from("lessons").select("id, title, course_id, courses(id, title)").eq("id",r).maybeSingle(),a=e?.courses?.title||"Curso Click Agro",o=e?.title||"Clase",n=c?.profiles?.full_name||"Alumno",i=process.env.ADMIN_ALERT_EMAIL||"profesores@clickagro.com.ar",{data:s}=await d.p.from("site_settings").select("value").eq("key","teacher_alert_email").maybeSingle();s?.value&&(i=s.value),await (0,l.ne)({teacherEmail:i,studentName:n,courseTitle:a,lessonTitle:o,questionContent:t.trim(),adminUrl:"http://localhost:3000/admin/preguntas"}).catch(e=>console.warn("No se pudo enviar email de notificaci\xf3n:",e))}catch(e){console.warn("Error en notificaci\xf3n de nueva pregunta:",e)}return s.NextResponse.json({success:!0,comment:{...c,replies:[]}})}catch(e){return console.error("[API_COMMENTS_POST_EXCEPTION]",e),s.NextResponse.json({error:e.message||"Error al guardar consulta"},{status:500})}}async function g(e){let a=await (0,c.mk)(e);if(!a.ok)return a.response;try{let{searchParams:r}=new URL(e.url),t=r.get("id");if(!t)return s.NextResponse.json({error:"Falta ID"},{status:400});if(!a.context.isAdmin&&!a.context.isTeacher){let{data:e}=await d.p.from("comments").select("user_id").eq("id",t).maybeSingle();if(!e||e.user_id!==a.context.user.id)return s.NextResponse.json({error:"No tienes permiso para eliminar este comentario."},{status:403})}let{error:o}=await d.p.from("comments").delete().eq("id",t);if(o)return s.NextResponse.json({error:o.message},{status:500});return s.NextResponse.json({success:!0})}catch(e){return s.NextResponse.json({error:e.message},{status:500})}}let x=new o.AppRouteRouteModule({definition:{kind:n.x.APP_ROUTE,page:"/api/comments/route",pathname:"/api/comments",filename:"route",bundlePath:"app/api/comments/route"},resolvedPagePath:"D:\\clickagro\\src\\app\\api\\comments\\route.ts",nextConfigOutput:"standalone",userland:t}),{requestAsyncStorage:m,staticGenerationAsyncStorage:b,serverHooks:h}=x,v="/api/comments/route";function y(){return(0,i.patchFetch)({serverHooks:h,staticGenerationAsyncStorage:b})}},18485:(e,a,r)=>{r.d(a,{B:()=>o});let t=["academiaclickagro@gmail.com","matiasvidal11972@gmail.com","info@clickagro.com"];function o(e){return!!e&&t.includes(e.trim().toLowerCase())}},64450:(e,a,r)=>{r.d(a,{KI:()=>d,M6:()=>p,jC:()=>c,ne:()=>l});var t=r(82591),o=r(18316);let n=process.env.RESEND_API_KEY||"re_placeholder_key",i=process.env.RESEND_FROM_EMAIL||"Academia Click Agro <notificaciones@academiaclickagro.com.ar>";async function s(){let e=process.env.RESEND_API_KEY||"",a=process.env.RESEND_FROM_EMAIL||i;try{let{data:r}=await o.p.from("site_settings").select("key, value").in("key",["resend_api_key","resend_from_email"]);if(r&&r.length>0){let t=r.find(e=>"resend_api_key"===e.key),o=r.find(e=>"resend_from_email"===e.key);t?.value&&""!==t.value.trim()&&(e=t.value.trim()),o?.value&&""!==o.value.trim()&&(a=o.value.trim())}}catch(e){console.warn("[RESEND_CONFIG] No se pudo leer site_settings, utilizando variables de entorno:",e)}let r=e||n;return{apiKey:r,fromEmail:a,client:new t.R(r)}}async function d({email:e,fullName:a,courseOrComboTitle:r,classroomUrl:t,temporaryPassword:o}){try{let{client:n,fromEmail:i}=await s(),d=`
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

            ${o?`
              <div class="credentials">
                <strong>Tus datos de acceso a la plataforma:</strong><br>
                • <b>Email:</b> ${e}<br>
                • <b>Contrase\xf1a temporal:</b> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">${o}</code><br>
                <small style="color: #64748b; display: block; margin-top: 6px;">(Te recomendamos cambiarla en tu primer ingreso desde tu perfil).</small>
              </div>
            `:`
              <p>Puedes acceder de inmediato con tus credenciales habituales.</p>
            `}

            <div style="text-align: center;">
              <a href="${t}" class="btn">Ingresar al Aula Virtual</a>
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
    `,l=await n.emails.send({from:i,to:e,subject:`\xa1Bienvenido a Click Agro! Acceso a "${r}"`,html:d});return console.log(`[RESEND] Email de bienvenida enviado a ${e}. ID: ${l.data?.id}`),l}catch(e){return console.error("[RESEND_WELCOME_ERROR]",e),null}}async function l({teacherEmail:e=process.env.ADMIN_ALERT_EMAIL||"profesores@clickagro.com.ar",studentName:a,courseTitle:r,lessonTitle:t,questionContent:o,adminUrl:n}){try{let{client:i,fromEmail:d}=await s(),l=`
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
            ${t?`<p style="margin: 4px 0;">🎬 <b>Lecci\xf3n:</b> ${t}</p>`:""}

            <div class="quote">
              "${o}"
            </div>

            <div style="text-align: center; margin-top: 24px;">
              <a href="${n}" class="btn">Responder en el Panel Docente</a>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,c=await i.emails.send({from:d,to:e,subject:`[Consulta Docente] ${a} pregunt\xf3 en "${r}"`,html:l});return console.log(`[RESEND] Notificaci\xf3n enviada al docente (${e}). ID: ${c.data?.id}`),c}catch(e){return console.error("[RESEND_QUESTION_ALERT_ERROR]",e),null}}async function c({recipientEmail:e,customApiKey:a,customFromEmail:r}){let{apiKey:o,fromEmail:n}=await s(),i=a&&""!==a.trim()?a.trim():o,d=r&&""!==r.trim()?r.trim():n;if(!i||i.includes("placeholder")||i.length<10)throw Error("La API Key de Resend no est\xe1 configurada o es inv\xe1lida.");let l=new t.R(i),c=`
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
  `;return await l.emails.send({from:d,to:e,subject:"✓ [Prueba de Conexi\xf3n] Integraci\xf3n de Resend Activa - Academia Click Agro",html:c})}async function p({email:e,fullName:a,comboTitle:r,pdfUrl:t}){try{let{client:o,fromEmail:n}=await s(),i=`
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
              <a href="${t}" class="btn">Descargar Agenda AGRO 2027 (PDF)</a>
            </div>

            <p style="font-size: 12px; color: #64748b; word-break: break-all;">
              Si el bot\xf3n no abre autom\xe1ticamente, copi\xe1 y peg\xe1 este enlace en tu navegador:<br>
              <a href="${t}" style="color: #166534;">${t}</a>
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
    `,d=await o.emails.send({from:n,to:e,subject:"Tu Agenda AGRO 2027 Digital de regalo ya est\xe1 lista \xb7 Academia Click Agro",html:i});return{success:!0,data:d}}catch(e){return console.error("[RESEND_AGENDA_GIFT_EMAIL_ERROR]",e),{success:!1,error:e}}}new t.R(n)},36214:(e,a,r)=>{r.d(a,{cH:()=>l,kF:()=>d,mk:()=>s});var t=r(87070),o=r(18316),n=r(18485);function i(e){let a=e.headers.get("authorization")||e.headers.get("Authorization");if(!a||!a.startsWith("Bearer "))return null;let r=a.slice(7).trim();return r.length>0?r:null}async function s(e){let a=i(e);if(!a)return{ok:!1,response:t.NextResponse.json({success:!1,error:"No autenticado. Falta token de autorizaci\xf3n."},{status:401})};let{data:r,error:s}=await o.p.auth.getUser(a);if(s||!r?.user)return{ok:!1,response:t.NextResponse.json({success:!1,error:"Sesi\xf3n inv\xe1lida o expirada."},{status:401})};let d=r.user,{data:l}=await o.p.from("profiles").select("role").eq("id",d.id).maybeSingle(),c=(0,n.B)(d.email),p=c?"admin":l?.role||"student";return{ok:!0,context:{user:d,role:p,isAdmin:"admin"===p||c,isTeacher:"teacher"===p}}}async function d(e,a={}){let r=await s(e);return r.ok?r.context.isAdmin||!0===a.allowTeacher&&r.context.isTeacher?r:{ok:!1,response:t.NextResponse.json({success:!1,error:"Acceso denegado. Se requieren permisos de administrador."},{status:403})}:r}async function l(e){let a=i(e);if(!a)return null;let{data:r,error:t}=await o.p.auth.getUser(a);if(t||!r?.user)return null;let s=r.user,{data:d}=await o.p.from("profiles").select("role").eq("id",s.id).maybeSingle(),l=(0,n.B)(s.email),c=l?"admin":d?.role||"student";return{user:s,role:c,isAdmin:"admin"===c||l,isTeacher:"teacher"===c}}},18316:(e,a,r)=>{r.d(a,{p:()=>n});var t=r(47495);let o=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||"service-role-key-placeholder-for-build",n=(0,t.eI)("https://kigeuajghtzzzyfkljrs.supabase.co",o,{auth:{autoRefreshToken:!1,persistSession:!1},global:{fetch:(e,a={})=>fetch(e,{...a,cache:"no-store"})}})}};var a=require("../../../webpack-runtime.js");a.C(e);var r=e=>a(a.s=e),t=a.X(0,[9276,346,2591],()=>r(82987));module.exports=t})();