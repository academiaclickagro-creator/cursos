import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { first_name, last_name, dni, phone, email, password } = body;

    const cleanFirstName = (first_name || '').trim();
    const cleanLastName = (last_name || '').trim();
    const cleanDni = String(dni || '').replace(/\D/g, '');
    const cleanPhone = (phone || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const rawPassword = typeof password === 'string' ? password : '';

    if (!cleanFirstName) {
      return NextResponse.json({ error: 'El nombre es obligatorio.' }, { status: 400 });
    }

    if (!cleanLastName) {
      return NextResponse.json({ error: 'El apellido es obligatorio.' }, { status: 400 });
    }

    if (cleanDni.length < 7 || cleanDni.length > 10) {
      return NextResponse.json(
        { error: 'Ingresá un DNI válido (entre 7 y 10 dígitos).' },
        { status: 400 }
      );
    }

    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 6) {
      return NextResponse.json(
        { error: 'Ingresá un número de teléfono o WhatsApp válido.' },
        { status: 400 }
      );
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Ingresá un correo electrónico válido.' },
        { status: 400 }
      );
    }

    if (rawPassword.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres.' },
        { status: 400 }
      );
    }

    // Verificar si ya existe un perfil con ese correo
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        {
          error:
            'Ya existe una cuenta registrada con ese correo electrónico. Iniciá sesión con tu contraseña.',
        },
        { status: 409 }
      );
    }

    const fullName = `${cleanFirstName} ${cleanLastName}`.trim();

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password: rawPassword,
      email_confirm: true,
      user_metadata: {
        first_name: cleanFirstName,
        last_name: cleanLastName,
        full_name: fullName,
        dni: cleanDni,
        phone: cleanPhone,
        role: 'student',
      },
    });

    if (createErr || !created?.user) {
      const msg = createErr?.message || '';
      if (msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered')) {
        return NextResponse.json(
          {
            error:
              'Ya existe una cuenta registrada con ese correo electrónico. Iniciá sesión con tu contraseña.',
          },
          { status: 409 }
        );
      }
      console.error('[AUTH_REGISTER_ERROR]', createErr);
      return NextResponse.json(
        { error: msg || 'No se pudo completar el registro del alumno.' },
        { status: 500 }
      );
    }

    await supabaseAdmin.from('profiles').upsert(
      {
        id: created.user.id,
        email: cleanEmail,
        full_name: fullName,
        role: 'student',
      },
      { onConflict: 'id' }
    );

    return NextResponse.json({
      success: true,
      user: {
        id: created.user.id,
        email: cleanEmail,
        full_name: fullName,
      },
    });
  } catch (err: any) {
    console.error('[AUTH_REGISTER_EXCEPTION]', err);
    return NextResponse.json(
      { error: err?.message || 'Error interno al registrar el alumno.' },
      { status: 500 }
    );
  }
}
