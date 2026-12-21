import { NextRequest, NextResponse } from 'next/server';
import { sendTestEmail } from '@/lib/resend';
import { requireAdmin } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { recipientEmail, apiKey, fromEmail } = body;

    const targetEmail = recipientEmail || 'admin@clickagro.com.ar';

    // 2. Disparar el envío de prueba a través de Resend
    const result = await sendTestEmail({
      recipientEmail: targetEmail,
      customApiKey: apiKey,
      customFromEmail: fromEmail,
    });

    if (result?.error) {
      return NextResponse.json(
        {
          success: false,
          error: `Error reportado por la API de Resend: ${result.error.message || JSON.stringify(result.error)}`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `¡Correo de prueba enviado con éxito a ${targetEmail}!`,
      data: result?.data,
    });
  } catch (err: any) {
    console.error('Error al probar conexión con Resend:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Error al conectar con los servidores de Resend',
      },
      { status: 500 }
    );
  }
}
