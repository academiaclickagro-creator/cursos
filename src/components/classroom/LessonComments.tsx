'use client';

import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Send, 
  CornerDownRight, 
  GraduationCap, 
  User, 
  Clock, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  HelpCircle,
  Sparkles
} from 'lucide-react';
import { authFetch } from '@/lib/authFetch';

export interface CommentItem {
  id: string;
  lesson_id: string;
  user_id: string;
  content: string;
  parent_id?: string | null;
  created_at: string;
  profiles?: {
    full_name?: string;
    avatar_url?: string;
    role?: string;
  };
  replies?: CommentItem[];
}

interface LessonCommentsProps {
  lessonId: string;
  lessonTitle?: string;
  currentUser?: {
    id: string;
    full_name?: string;
    role?: string;
    email?: string;
  } | null;
}

export const LessonComments: React.FC<LessonCommentsProps> = ({
  lessonId,
  lessonTitle = 'Clase',
  currentUser,
}) => {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReplying, setIsReplying] = useState<string | null>(null);
  const [alertSuccess, setAlertSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isCurrentUserTeacher = currentUser?.role === 'teacher' || currentUser?.role === 'admin';

  // 1. Cargar comentarios de la clase activa vía API
  const loadComments = async () => {
    if (!lessonId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/comments?lesson_id=${lessonId}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al cargar consultas');
      }
      setComments(data.comments || []);
    } catch (err: any) {
      console.error('Error cargando consultas de la clase:', err);
      setErrorMessage('No se pudieron cargar las consultas previas.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadComments();
    setNewCommentText('');
    setReplyToId(null);
  }, [lessonId]);

  // 2. Publicar una nueva consulta de alumno
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || isSubmitting) return;

    if (!currentUser?.id) {
      setErrorMessage('Debes iniciar sesión para publicar una consulta.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await authFetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lesson_id: lessonId,
          user_id: currentUser.id,
          content: newCommentText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al enviar la consulta');
      }

      const newComment: CommentItem = data.comment || {
        id: crypto.randomUUID(),
        lesson_id: lessonId,
        user_id: currentUser.id,
        content: newCommentText.trim(),
        created_at: new Date().toISOString(),
        profiles: {
          full_name: currentUser.full_name || 'Tú',
          role: currentUser.role || 'student',
        },
        replies: [],
      };

      setComments((prev) => [newComment, ...prev]);
      setNewCommentText('');
      setAlertSuccess(true);
      setTimeout(() => setAlertSuccess(false), 5000);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'No se pudo enviar la consulta.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Responder a una consulta (profesor o alumno)
  const handlePostReply = async (parentId: string) => {
    const text = replyTextMap[parentId];
    if (!text || !text.trim() || isReplying) return;

    if (!currentUser?.id) {
      setErrorMessage('Debes iniciar sesión para responder.');
      return;
    }

    setIsReplying(parentId);
    setErrorMessage(null);

    try {
      const res = await authFetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lesson_id: lessonId,
          user_id: currentUser.id,
          content: text.trim(),
          parent_id: parentId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al enviar respuesta');
      }

      const addedReply: CommentItem = data.comment || {
        id: crypto.randomUUID(),
        lesson_id: lessonId,
        user_id: currentUser.id,
        content: text.trim(),
        parent_id: parentId,
        created_at: new Date().toISOString(),
        profiles: {
          full_name: currentUser.full_name || 'Profesor',
          role: currentUser.role || 'teacher',
        },
      };

      setComments((prev) =>
        prev.map((c) => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: [...(c.replies || []), addedReply],
            };
          }
          return c;
        })
      );

      setReplyTextMap((prev) => ({ ...prev, [parentId]: '' }));
      setReplyToId(null);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Error al publicar la respuesta.');
    } finally {
      setIsReplying(null);
    }
  };

  // 4. Eliminar comentario
  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('¿Estás seguro de eliminar este comentario?')) return;
    try {
      const res = await authFetch(`/api/comments?id=${commentId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Error al eliminar');

      setComments((prev) =>
        prev
          .filter((c) => c.id !== commentId)
          .map((c) => ({
            ...c,
            replies: (c.replies || []).filter((r) => r.id !== commentId),
          }))
      );
    } catch (err: any) {
      alert(`No se pudo eliminar: ${err.message || err}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera del Foro de la Clase */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-agro-500/10 border border-agro-500/20 text-agro-600 dark:text-agro-400 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-agro-600 dark:text-agro-400">
                Foro de Consultas
              </span>
              <span className="text-[10px] font-medium text-zinc-400">
                • {lessonTitle}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
              Preguntas y Consultas al Profesor
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
            {comments.length} {comments.length === 1 ? 'consulta' : 'consultas'} en esta clase
          </span>
          <button
            type="button"
            onClick={loadComments}
            className="text-xs text-agro-600 dark:text-agro-400 hover:underline font-semibold px-2 py-1"
            title="Actualizar consultas"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* Formulario para que el alumno deje su consulta */}
      <form onSubmit={handlePostComment} className="p-4 sm:p-5 rounded-2xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-agro-500" />
            <span>¿Tienes alguna consulta sobre {lessonTitle}?</span>
          </label>
          <span className="text-[11px] text-zinc-400">
            El profesor te responderá en este hilo
          </span>
        </div>

        <textarea
          rows={3}
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          placeholder={`Escribe aquí tu duda, consulta técnica o pregunta sobre los temas de esta clase...`}
          className="w-full px-4 py-3 text-xs sm:text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500 resize-none transition-all"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Al enviar tu consulta, el docente recibe una notificación para responder a la brevedad.</span>
          </p>

          <button
            type="submit"
            disabled={isSubmitting || !newCommentText.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-agro-500 hover:bg-agro-600 text-white font-bold text-xs sm:text-sm shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enviando consulta...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Enviar Consulta al Profesor</span>
              </>
            )}
          </button>
        </div>

        {alertSuccess && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>¡Tu consulta fue enviada con éxito! El profesor fue notificado y responderá en este espacio.</span>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}
      </form>

      {/* Lista de Consultas y Respuestas de la Clase */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-10 text-center flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 text-agro-500 animate-spin" />
            <span className="text-xs text-zinc-400">Cargando consultas de esta clase...</span>
          </div>
        ) : comments.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
            <MessageSquare className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Aún no hay consultas en esta clase.
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Si tienes alguna duda sobre el contenido o la práctica, ¡sé el primero en consultar arriba!
            </p>
          </div>
        ) : (
          comments.map((item) => {
            const replies = item.replies || [];
            const hasTeacherReply = replies.some(
              (r) => r.profiles?.role === 'teacher' || r.profiles?.role === 'admin'
            );
            const isAuthor = currentUser?.id && currentUser.id === item.user_id;
            const canDelete = isAuthor || isCurrentUserTeacher;

            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-3"
              >
                {/* Cabecera de la Consulta */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-black text-xs text-zinc-700 dark:text-zinc-300 shrink-0">
                      {item.profiles?.full_name?.charAt(0) || <User className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {item.profiles?.full_name || 'Alumno'}
                        </span>
                        {item.profiles?.role === 'teacher' || item.profiles?.role === 'admin' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-agro-500/15 text-agro-600 dark:text-agro-400 border border-agro-500/30">
                            <GraduationCap className="w-3 h-3" />
                            Docente
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(item.created_at).toLocaleString('es-AR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Estado de respuesta */}
                  <div className="flex items-center gap-2">
                    {hasTeacherReply ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        Respondida por el profesor
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <Clock className="w-3 h-3" />
                        Esperando respuesta docente
                      </span>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(item.id)}
                        className="p-1 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        title="Eliminar consulta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Pregunta del Alumno */}
                <p className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed pl-12 whitespace-pre-line">
                  {item.content}
                </p>

                {/* Respuestas del Hilo (Profesor y participantes) */}
                {replies.length > 0 && (
                  <div className="pl-6 sm:pl-12 space-y-2.5 pt-2">
                    {replies.map((reply) => {
                      const isReplyTeacher =
                        reply.profiles?.role === 'teacher' || reply.profiles?.role === 'admin';
                      const canDeleteReply =
                        (currentUser?.id && currentUser.id === reply.user_id) || isCurrentUserTeacher;

                      return (
                        <div
                          key={reply.id}
                          className={`p-3.5 rounded-xl border space-y-1.5 transition-colors ${
                            isReplyTeacher
                              ? 'bg-agro-50/70 dark:bg-agro-950/30 border-agro-500/30 ring-1 ring-agro-500/20'
                              : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <CornerDownRight className="w-3.5 h-3.5 text-zinc-400" />
                              <div className="w-5 h-5 rounded-full bg-agro-500 text-white flex items-center justify-center font-bold text-[9px]">
                                {reply.profiles?.full_name?.charAt(0) || 'P'}
                              </div>
                              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                                {reply.profiles?.full_name || 'Profesor'}
                              </span>

                              {isReplyTeacher && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-bold bg-agro-500 text-white shadow-2xs">
                                  <GraduationCap className="w-3 h-3" />
                                  Respuesta Oficial del Docente
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-zinc-400">
                                {new Date(reply.created_at).toLocaleString('es-AR', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {canDeleteReply && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(reply.id)}
                                  className="p-1 text-zinc-400 hover:text-rose-500"
                                  title="Eliminar respuesta"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-zinc-700 dark:text-zinc-300 pl-6 leading-relaxed whitespace-pre-line">
                            {reply.content}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Botón para abrir el formulario de respuesta */}
                <div className="pl-12 pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setReplyToId(replyToId === item.id ? null : item.id)}
                    className="text-xs font-bold text-agro-600 dark:text-agro-400 hover:underline flex items-center gap-1"
                  >
                    <CornerDownRight className="w-3.5 h-3.5" />
                    <span>
                      {replyToId === item.id
                        ? 'Cerrar respuesta'
                        : isCurrentUserTeacher
                        ? 'Responder a esta consulta como profesor'
                        : 'Responder o agregar comentario'}
                    </span>
                  </button>
                </div>

                {/* Caja para escribir respuesta */}
                {replyToId === item.id && (
                  <div className="pl-6 sm:pl-12 pt-2 animate-in fade-in space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyTextMap[item.id] || ''}
                        onChange={(e) =>
                          setReplyTextMap({ ...replyTextMap, [item.id]: e.target.value })
                        }
                        placeholder={
                          isCurrentUserTeacher
                            ? 'Escribe la respuesta del profesor para el alumno...'
                            : 'Escribe tu respuesta o aporte a esta consulta...'
                        }
                        className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-agro-500"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handlePostReply(item.id);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handlePostReply(item.id)}
                        disabled={isReplying === item.id || !replyTextMap[item.id]?.trim()}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 text-white ${
                          isCurrentUserTeacher
                            ? 'bg-agro-500 hover:bg-agro-600'
                            : 'bg-zinc-800 hover:bg-zinc-700'
                        }`}
                      >
                        {isReplying === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>{isCurrentUserTeacher ? 'Publicar como Profesor' : 'Responder'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
