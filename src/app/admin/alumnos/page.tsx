'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  Edit3,
  BookOpen,
  Calendar,
  Clock,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  X,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Phone,
  Mail,
  User,
  IdCard,
} from 'lucide-react';
import { authFetch } from '@/lib/authFetch';

interface StudentCourseItem {
  course_id: string;
  title: string;
  slug: string;
  enrolled_at: string;
  enrolled_at_formatted: string | null;
  via_combo: string | null;
  first_accessed_at: string | null;
  first_accessed_formatted: string | null;
  expires_at: string | null;
  expires_at_formatted: string | null;
  days_remaining: number | null;
  status: 'not_started' | 'active' | 'expiring_soon' | 'expired';
}

interface StudentItem {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  dni: string;
  phone: string;
  role: string;
  created_at: string;
  created_at_formatted: string | null;
  courses: StudentCourseItem[];
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de edición y detalle de cursos
  const [selectedStudent, setSelectedStudent] = useState<StudentItem | null>(null);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    dni: '',
    phone: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStudents = async () => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/admin/students', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setStudents(data.students || []);
      }
    } catch (err) {
      console.error('Error al cargar listado de alumnos:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((st) => {
      const nameMatch = (st.full_name || '').toLowerCase().includes(q);
      const dniMatch = (st.dni || '').toLowerCase().includes(q);
      const emailMatch = (st.email || '').toLowerCase().includes(q);
      const phoneMatch = (st.phone || '').toLowerCase().includes(q);
      const courseMatch = st.courses.some((c) => (c.title || '').toLowerCase().includes(q));
      return nameMatch || dniMatch || emailMatch || phoneMatch || courseMatch;
    });
  }, [students, searchQuery]);

  const handleOpenEdit = (student: StudentItem) => {
    setSelectedStudent(student);
    setEditForm({
      first_name: student.first_name || '',
      last_name: student.last_name || '',
      dni: student.dni || '',
      phone: student.phone || '',
      email: student.email || '',
      password: '',
    });
    setShowPassword(false);
    setFeedback(null);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await authFetch('/api/admin/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedStudent.id,
          ...editForm,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudo actualizar el alumno.');
      }

      setFeedback({ type: 'success', text: data.message || 'Cambios guardados con éxito.' });
      setEditForm((prev) => ({ ...prev, password: '' }));
      await loadStudents();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error al guardar cambios.' });
    } finally {
      setIsSaving(false);
    }
  };

  const renderValidityBadge = (c: StudentCourseItem) => {
    if (c.status === 'expired') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
          <AlertTriangle className="w-3 h-3" />
          Venció el {c.expires_at_formatted}
        </span>
      );
    }
    if (c.status === 'expiring_soon') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          <Clock className="w-3 h-3" />
          Vence el {c.expires_at_formatted} ({c.days_remaining} d)
        </span>
      );
    }
    if (c.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 className="w-3 h-3" />
          Vence el {c.expires_at_formatted}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
        <Clock className="w-3 h-3" />
        Sin iniciar (4 meses al ingresar)
      </span>
    );
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-agro-600 dark:text-agro-400 uppercase tracking-wider">
            <Users className="w-4 h-4" />
            <span>Gestión de Estudiantes</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white mt-1">
            Listado de Alumnos
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            Consultá y editá datos personales, contraseñas de acceso, cursos adquiridos y fechas de vencimiento.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStudents}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar listado</span>
        </button>
      </div>

      {/* Buscador y contador */}
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, DNI, email, teléfono o curso..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
          />
        </div>

        <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Mostrando <strong className="text-zinc-900 dark:text-white">{filteredStudents.length}</strong> de{' '}
          <strong className="text-zinc-900 dark:text-white">{students.length}</strong> alumnos
        </div>
      </div>

      {/* Tabla principal */}
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center text-zinc-400">
            <Loader2 className="w-8 h-8 animate-spin text-agro-500 mb-3" />
            <span className="text-xs font-medium">Cargando alumnos y cursos adquiridos...</span>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-14 text-center text-xs text-zinc-400">
            No se encontraron alumnos con ese criterio de búsqueda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-zinc-600 dark:text-zinc-300">
              <thead className="bg-zinc-50 dark:bg-zinc-900/70 uppercase text-[10px] font-bold text-zinc-400 border-b border-zinc-200 dark:border-zinc-700">
                <tr>
                  <th className="px-4 py-3.5">Alumno</th>
                  <th className="px-4 py-3.5">Contacto</th>
                  <th className="px-4 py-3.5">Cursos Adquiridos y Vencimiento (GMT-3)</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-700/50">
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-700/25 transition-colors align-top">
                    <td className="px-4 py-4">
                      <p className="font-bold text-zinc-900 dark:text-white text-sm">
                        {st.full_name}
                      </p>
                      <p className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-300 mt-1">
                        <IdCard className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>DNI: {st.dni || 'Sin registrar'}</span>
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Alta: {st.created_at_formatted || '—'}
                      </p>
                    </td>

                    <td className="px-4 py-4 space-y-1">
                      <p className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200">
                        <Mail className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>{st.email}</span>
                      </p>
                      <p className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>{st.phone || 'Sin teléfono'}</span>
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      {st.courses.length === 0 ? (
                        <span className="text-zinc-400 italic">Sin cursos adquiridos</span>
                      ) : (
                        <div className="space-y-2">
                          {st.courses.map((c) => (
                            <div
                              key={c.course_id}
                              className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-700/60 flex flex-col gap-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-zinc-800 dark:text-zinc-100 flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5 text-agro-500 shrink-0" />
                                  <span>{c.title}</span>
                                </span>
                                {renderValidityBadge(c)}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-zinc-400">
                                <span>Adquirido: {c.enrolled_at_formatted || '—'}</span>
                                {c.via_combo && <span>• Vía combo: {c.via_combo}</span>}
                                {c.first_accessed_formatted && (
                                  <span>• Primer ingreso: {c.first_accessed_formatted}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(st)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-agro-500 hover:bg-agro-600 text-white font-bold text-xs shadow-xs transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar / Ver Cursos</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Edición de Datos Personales, Contraseña y Cursos */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-7 shadow-2xl my-8 max-h-[90vh] overflow-y-auto space-y-6">
            <button
              type="button"
              onClick={() => setSelectedStudent(null)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-agro-600 dark:text-agro-400">
                Ficha del Alumno
              </span>
              <h2 className="text-xl font-black text-zinc-900 dark:text-white mt-0.5">
                {selectedStudent.full_name}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Modificá los datos personales o asigná una nueva contraseña de ingreso al Campus Virtual.
              </p>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Nombre *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={editForm.first_name}
                      onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Apellido *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={editForm.last_name}
                      onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    DNI
                  </label>
                  <div className="relative">
                    <IdCard className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editForm.dni}
                      onChange={(e) => setEditForm({ ...editForm, dni: e.target.value.replace(/[^\d.]/g, '') })}
                      placeholder="35123456"
                      maxLength={12}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      placeholder="+54 9 11 ..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Correo Electrónico *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Nueva Contraseña de Ingreso (Opcional)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder="Dejá vacío para mantener la contraseña actual (mín. 6 caracteres si la cambiás)"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-agro-500 hover:bg-agro-600 text-white font-bold shadow-sm disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isSaving ? 'Guardando...' : 'Guardar Datos del Alumno'}</span>
                </button>
              </div>
            </form>

            {/* Cursos adquiridos y vencimientos */}
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-agro-500" />
                <span>Cursos Adquiridos y Fechas de Vencimiento ({selectedStudent.courses.length})</span>
              </h3>

              {selectedStudent.courses.length === 0 ? (
                <p className="text-xs text-zinc-400 italic py-2">
                  Este alumno aún no tiene cursos adquiridos.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedStudent.courses.map((c) => (
                    <div
                      key={c.course_id}
                      className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-zinc-900 dark:text-zinc-100">
                          {c.title}
                        </span>
                        {renderValidityBadge(c)}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
                        <div>
                          <span className="font-semibold block text-zinc-400">Fecha de compra:</span>
                          <span>{c.enrolled_at_formatted || '—'}</span>
                        </div>
                        <div>
                          <span className="font-semibold block text-zinc-400">Primer ingreso:</span>
                          <span>{c.first_accessed_formatted || 'Pendiente'}</span>
                        </div>
                        <div>
                          <span className="font-semibold block text-zinc-400">Fecha de vencimiento:</span>
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">
                            {c.expires_at_formatted || '4 meses desde el 1° ingreso'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
