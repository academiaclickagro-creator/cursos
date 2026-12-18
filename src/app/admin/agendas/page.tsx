'use client';

import React from 'react';
import { Calendar, ExternalLink } from 'lucide-react';

export default function AdminAgendasPage() {
  return (
    <div className="flex flex-col flex-1 min-h-screen bg-zinc-100 dark:bg-zinc-950">
      {/* Barra superior integrada */}
      <div className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-zinc-900 dark:text-white leading-tight">
              Administración de Venta de Agendas AGRO 2027
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Gestión integral de pedidos físicos, ediciones digitales, despachos, precios y envíos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/agenda-agro-2027.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors"
          >
            <span>Ver Landing Agenda 2027</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/agendas-admin.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-agro-500 hover:bg-agro-600 text-white text-xs font-bold shadow-xs transition-colors"
          >
            <span>Abrir en pantalla completa</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Panel Administrativo de Agendas embebido */}
      <div className="flex-1 w-full bg-white">
        <iframe
          src="/agendas-admin.html"
          title="Panel Administrativo de Venta de Agendas AGRO 2027"
          className="w-full h-[calc(100vh-68px)] border-0 block"
        />
      </div>
    </div>
  );
}
