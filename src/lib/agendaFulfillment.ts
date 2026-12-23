import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { sendDigitalAgendaGiftEmail } from '@/lib/resend';
import type { AgendaProductId } from '@/lib/comboProducts';

export interface ShippingDataInput {
  dni?: string;
  direccion?: string;
  ciudad?: string;
  provincia?: string;
  cp?: string;
}

interface FulfillAgendaParams {
  agendaIds: AgendaProductId[];
  includesGiftDigitalAgenda?: boolean;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string | null;
  amountPaid: number;
  paymentId: string;
  comboTitle: string;
  appBaseUrl: string;
  shippingData?: ShippingDataInput | null;
}

function formatArgentinaDate(): string {
  return new Date().toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });
}

/**
 * Registra pedidos de Agenda Digital / Física en sus tablas operativas y envía el email digital si corresponde.
 */
export async function fulfillComboAgendas({
  agendaIds,
  includesGiftDigitalAgenda = false,
  buyerName,
  buyerEmail,
  buyerPhone,
  amountPaid,
  paymentId,
  comboTitle,
  appBaseUrl,
  shippingData,
}: FulfillAgendaParams): Promise<void> {
  const needsDigital = includesGiftDigitalAgenda || agendaIds.includes('agenda_digital');
  const needsPhysical = agendaIds.includes('agenda_fisica');
  const cleanDate = formatArgentinaDate();
  const safePhone = buyerPhone || 'Sin teléfono';

  if (needsDigital) {
    const agendaPdfUrl =
      process.env.AGENDA_DIGITAL_PDF_URL ||
      `${appBaseUrl}/agenda/Agenda%20agro%202027.pdf`;

    try {
      await sendDigitalAgendaGiftEmail({
        email: buyerEmail,
        fullName: buyerName,
        comboTitle,
        pdfUrl: agendaPdfUrl,
      });
    } catch (mailErr) {
      console.warn('[AGENDA_DIGITAL_EMAIL_WARN]', mailErr);
    }

    try {
      await supabaseAdmin.from('pedidos_digital').upsert(
        {
          id: `COMBO-DIG-${paymentId}`,
          fecha: cleanDate,
          nombre: buyerName,
          email: buyerEmail,
          tel: safePhone,
          cuotas: 'Combo Promocional',
          monto: includesGiftDigitalAgenda && !agendaIds.includes('agenda_digital') ? 0 : amountPaid,
          estado_pago: 'Confirmado',
          enviado: true,
          fecha_envio: new Date().toISOString(),
          enviado_por: 'Sistema Automático (Combo)',
          origen: includesGiftDigitalAgenda && !agendaIds.includes('agenda_digital')
            ? 'combo_regalo'
            : 'combo_promocional',
        },
        { onConflict: 'id' }
      );
    } catch (dbErr) {
      console.warn('[PEDIDOS_DIGITAL_INSERT_WARN]', dbErr);
    }
  }

  if (needsPhysical) {
    try {
      await supabaseAdmin.from('pedidos_fisica').upsert(
        {
          id: `COMBO-FIS-${paymentId}`,
          fecha: cleanDate,
          nombre: buyerName,
          dni: shippingData?.dni?.trim() || 'A confirmar',
          tel: safePhone,
          email: buyerEmail,
          direccion: shippingData?.direccion?.trim() || 'A confirmar',
          ciudad: shippingData?.ciudad?.trim() || 'A confirmar',
          provincia: shippingData?.provincia?.trim() || 'A confirmar',
          cp: shippingData?.cp?.trim() || '0000',
          notas: `Adquirida mediante combo: ${comboTitle}`,
          cuotas: 'Combo Promocional',
          monto: amountPaid,
          estado_pago: 'Confirmado',
          estado_despacho: 'Pendiente',
          origen: 'combo_promocional',
        },
        { onConflict: 'id' }
      );
    } catch (dbErr) {
      console.warn('[PEDIDOS_FISICA_INSERT_WARN]', dbErr);
    }
  }
}
