'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { isMasterAdminEmail } from '@/lib/adminConfig';
import Image from 'next/image';
import { 
  ShieldCheck, 
  ShoppingBag, 
  ArrowLeft, 
  Check, 
  CreditCard, 
  Tag, 
  Loader2, 
  AlertCircle,
  HelpCircle,
  Layers,
  Sparkles,
  Lock,
  Eye,
  EyeOff,
  Calendar,
  Truck
} from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabaseBrowser';
import { AGENDA_PRODUCT_OPTIONS } from '@/lib/comboProducts';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const courseId = searchParams.get('course_id');
  const comboId = searchParams.get('combo_id');

  const [item, setItem] = useState<any>(null);
  const [isCombo, setIsCombo] = useState(false);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [canSimulate, setCanSimulate] = useState(process.env.NODE_ENV !== 'production');
  const [isSimulating, setIsSimulating] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hasExistingPassword, setHasExistingPassword] = useState(false);
  const [shippingDni, setShippingDni] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingProvince, setShippingProvince] = useState('');
  const [shippingCp, setShippingCp] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 1. Cargar datos del producto y sesión del usuario
  useEffect(() => {
    async function loadItem() {
      setIsLoading(true);
      try {
        // Cargar datos del alumno si ya está autenticado
        const { data: authData } = await supabaseBrowser.auth.getUser();
        const currentUser = authData?.user;
        if (currentUser) {
          setCurrentUserId(currentUser.id);
          setHasExistingPassword(true);
          if (currentUser.email) setEmail(currentUser.email);

          // Recuperar contraseña de la sesión actual si el usuario inició sesión o se registró en esta sesión
          try {
            const rawSaved = sessionStorage.getItem('clickagro_session_pwd');
            if (rawSaved) {
              const parsed = JSON.parse(rawSaved);
              if (
                parsed?.email &&
                currentUser.email &&
                parsed.email.toLowerCase() === currentUser.email.toLowerCase() &&
                parsed.password
              ) {
                setPassword(parsed.password);
              }
            }
          } catch {}
          const meta = currentUser.user_metadata || {};
          if (meta.first_name) setFirstName(meta.first_name);
          if (meta.last_name) setLastName(meta.last_name);
          if (meta.phone) setPhone(meta.phone);

          const { data: prof } = await supabaseBrowser
            .from('profiles')
            .select('full_name, role')
            .eq('id', currentUser.id)
            .maybeSingle();

          const isAdminAccount =
            prof?.role === 'admin' ||
            meta.role === 'admin' ||
            isMasterAdminEmail(currentUser.email);
          if (isAdminAccount) {
            setCanSimulate(true);
          }

          let nameToSplit = meta.full_name;
          if (!nameToSplit && prof?.full_name) {
            nameToSplit = prof.full_name;
          }

          if ((!meta.first_name || !meta.last_name) && nameToSplit) {
            const parts = nameToSplit.trim().split(' ');
            if (!meta.first_name) setFirstName(parts[0] || '');
            if (!meta.last_name) setLastName(parts.slice(1).join(' ') || '');
          }
        }

        if (courseId) {
          const { data: course } = await supabaseBrowser
            .from('courses')
            .select('*')
            .eq('id', courseId)
            .maybeSingle();

          setItem(course || {
            id: courseId,
            title: 'Curso de Especialización Agrícola',
            description: 'Acceso completo a lecciones en video, planillas y mentorías en vivo.',
            price: 28000,
          });
          setIsCombo(false);
        } else if (comboId) {
          // Usar /api/catalog (supabaseAdmin) para evitar que RLS oculte combo_courses al usuario final
          let combo: any = null;
          let catalogCourses: any[] = [];
          try {
            const catRes = await fetch('/api/catalog', { cache: 'no-store' });
            if (catRes.ok) {
              const catData = await catRes.json();
              catalogCourses = Array.isArray(catData?.courses) ? catData.courses : [];
              combo = (catData?.combos || []).find(
                (cb: any) => cb.id === comboId || cb.slug === comboId
              ) || null;
            }
          } catch (catErr) {
            console.error('[CHECKOUT_CATALOG_FETCH_ERROR]', catErr);
          }

          if (!combo) {
            const { data: fallbackCombo } = await supabaseBrowser
              .from('combos')
              .select('*, combo_courses(course_id, courses(id, title, slug, description, cover_image, price, is_published))')
              .eq('id', comboId)
              .maybeSingle();
            combo = fallbackCombo;
          }

          setItem(combo || {
            id: comboId,
            title: 'Combo Formativo Click Agro',
            description: 'Paquete integral con múltiples programas incluidos.',
            price: 55000,
          });
          setIsCombo(true);

          if (combo?.is_flexible) {
            const allowedCourseIds = (combo.combo_courses || [])
              .map((cc: any) => cc.course_id || cc.courses?.id)
              .filter(Boolean);
            const allowedAgendas = Array.isArray(combo.selectable_agendas)
              ? combo.selectable_agendas
              : [];

            if (allowedCourseIds.length > 0 || allowedAgendas.length > 0) {
              let filteredCourses: any[] = [];
              if (allowedCourseIds.length > 0) {
                if (catalogCourses.length > 0) {
                  const allowedSet = new Set(allowedCourseIds);
                  filteredCourses = catalogCourses
                    .filter((c: any) => allowedSet.has(c.id))
                    .map((c: any) => ({ ...c, productKind: 'course' }));
                } else {
                  const { data: pubCourses } = await supabaseBrowser
                    .from('courses')
                    .select('id, title, slug, description, cover_image, price')
                    .in('id', allowedCourseIds)
                    .eq('is_published', true)
                    .order('created_at', { ascending: false });
                  filteredCourses = (pubCourses || []).map((c: any) => ({ ...c, productKind: 'course' }));
                }
              }

              const agendaItems = AGENDA_PRODUCT_OPTIONS.filter((ag) =>
                allowedAgendas.includes(ag.id)
              ).map((ag) => ({
                id: ag.id,
                title: ag.title,
                description: ag.description,
                productKind: ag.id,
              }));

              setAvailableCourses([...filteredCourses, ...agendaItems]);
            } else {
              if (catalogCourses.length > 0) {
                setAvailableCourses(catalogCourses.map((c: any) => ({ ...c, productKind: 'course' })));
              } else {
                const { data: pubCourses } = await supabaseBrowser
                  .from('courses')
                  .select('id, title, slug, description, cover_image, price')
                  .eq('is_published', true)
                  .order('created_at', { ascending: false });
                setAvailableCourses((pubCourses || []).map((c: any) => ({ ...c, productKind: 'course' })));
              }
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }

    loadItem();
  }, [courseId, comboId]);

  // 2. Cálculo interactivo del precio
  const originalPrice = Number(item?.price || 0);
  let discountAmount = 0;

  if (appliedCoupon) {
    if (Number(appliedCoupon.discount_percent || 0) > 0) {
      discountAmount = (originalPrice * Number(appliedCoupon.discount_percent)) / 100;
    } else if (Number(appliedCoupon.discount_amount || 0) > 0) {
      discountAmount = Number(appliedCoupon.discount_amount);
    } else if (appliedCoupon.discount_type === 'percentage') {
      discountAmount = (originalPrice * Number(appliedCoupon.discount_value)) / 100;
    } else if (appliedCoupon.discount_value) {
      discountAmount = Number(appliedCoupon.discount_value);
    }
  }

  const finalPrice = Math.max(0, originalPrice - discountAmount);

  // 3. Validar Cupón de Descuento
  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim() || isValidatingCoupon) return;

    setIsValidatingCoupon(true);
    setCouponError(null);

    try {
      const cleanCode = couponCode.trim().replace(/\s+/g, '');

      const { data: coupon, error } = await supabaseBrowser
        .from('coupons')
        .select('*')
        .ilike('code', cleanCode)
        .maybeSingle();

      if (error || !coupon) {
        setCouponError('El cupón ingresado no existe o no es válido.');
        setAppliedCoupon(null);
        return;
      }

      if (!coupon.is_active) {
        setCouponError('Este cupón se encuentra inactivo.');
        setAppliedCoupon(null);
        return;
      }

      const expiryDate = coupon.valid_until || coupon.expires_at;
      if (expiryDate && new Date(expiryDate) < new Date()) {
        setCouponError('Este cupón ya ha expirado.');
        setAppliedCoupon(null);
        return;
      }

      if (coupon.max_uses !== null && coupon.uses_count >= coupon.max_uses) {
        setCouponError('Este cupón alcanzó el límite de usos permitidos.');
        setAppliedCoupon(null);
        return;
      }

      setAppliedCoupon(coupon);
      setCouponError(null);
    } catch {
      setCouponError('Error al validar el cupón.');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const validateBuyerForm = (): boolean => {
    if (!firstName.trim()) {
      setErrorMsg('Por favor, ingresa el nombre del alumno.');
      return false;
    }

    if (!lastName.trim()) {
      setErrorMsg('Por favor, ingresa el apellido del alumno.');
      return false;
    }

    if (!phone.trim() || phone.trim().replace(/\D/g, '').length < 6) {
      setErrorMsg('Por favor, ingresa un número de teléfono o WhatsApp válido.');
      return false;
    }

    if (!email || !email.includes('@')) {
      setErrorMsg('Ingresa un correo electrónico válido para recibir tu acceso al curso.');
      return false;
    }

    if (!currentUserId && password.length < 6) {
      setErrorMsg('Ingresa una contraseña de al menos 6 caracteres para acceder a tu Aula Virtual.');
      return false;
    }

    if (currentUserId && password.length > 0 && password.length < 6) {
      setErrorMsg('Si deseas cambiar tu contraseña, debe tener al menos 6 caracteres.');
      return false;
    }

    if (isCombo && item?.is_flexible) {
      const requiredCount = Number(item.max_selectable_courses) || 2;
      if (selectedCourseIds.length !== requiredCount) {
        setErrorMsg(
          `Debes elegir exactamente ${requiredCount} ${
            requiredCount === 1 ? 'producto' : 'productos'
          } de la lista para continuar.`
        );
        return false;
      }

      if (selectedCourseIds.includes('agenda_fisica')) {
        if (
          !shippingDni.trim() ||
          !shippingAddress.trim() ||
          !shippingCity.trim() ||
          !shippingProvince.trim() ||
          !shippingCp.trim()
        ) {
          setErrorMsg(
            'Completá todos los datos de envío (DNI, dirección, ciudad, provincia y código postal) para recibir tu Agenda Física.'
          );
          return false;
        }
      }
    }

    return true;
  };

  const buildCheckoutPayload = () => {
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const includesPhysicalAgenda = isCombo && item?.is_flexible && selectedCourseIds.includes('agenda_fisica');
    return {
      user_id: currentUserId,
      course_id: isCombo ? null : item?.id,
      combo_id: isCombo ? item?.id : null,
      selected_course_ids: isCombo && item?.is_flexible ? selectedCourseIds : undefined,
      shipping_data: includesPhysicalAgenda
        ? {
            dni: shippingDni.trim(),
            direccion: shippingAddress.trim(),
            ciudad: shippingCity.trim(),
            provincia: shippingProvince.trim(),
            cp: shippingCp.trim(),
          }
        : undefined,
      coupon_code: appliedCoupon ? appliedCoupon.code : null,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      full_name: fullName,
      phone: phone.trim(),
      user_email: email.trim().toLowerCase(),
      password: password || undefined,
    };
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
    } catch {
      // Continuar sin token si no hay sesión
    }
    return headers;
  };

  // 4. Iniciar Checkout Real con Mercado Pago (Preferencia Checkout Pro)
  const handleProceedToPayment = async () => {
    if (!validateBuyerForm()) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const payload = buildCheckoutPayload();
      if (password.length >= 6) {
        try {
          sessionStorage.setItem(
            'clickagro_session_pwd',
            JSON.stringify({ email: payload.user_email, password })
          );
        } catch {}
      }
      const headers = await getAuthHeaders();

      const response = await fetch('/api/checkout/preference', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Ocurrió un error al iniciar el pago en Mercado Pago.');
      }

      const redirectUrl = data.checkout_url || data.init_point || data.sandbox_init_point;
      if (!redirectUrl) {
        throw new Error('Mercado Pago no devolvió un enlace de pago válido.');
      }

      window.location.href = redirectUrl;
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'Ocurrió un error al procesar la sesión de pago.');
      setIsSubmitting(false);
    }
  };

  // 5. Simulación de pago restringida a desarrollo o administradores autenticados
  const handleSimulatePayment = async () => {
    if (!validateBuyerForm()) return;

    setIsSimulating(true);
    setErrorMsg(null);

    try {
      const payload = buildCheckoutPayload();
      if (password.length >= 6) {
        try {
          sessionStorage.setItem(
            'clickagro_session_pwd',
            JSON.stringify({ email: payload.user_email, password })
          );
        } catch {}
      }
      const headers = await getAuthHeaders();

      const response = await fetch('/api/checkout/simulate', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Ocurrió un error al simular el pago.');
      }

      if (data.temp_password) {
        try {
          await supabaseBrowser.auth.signInWithPassword({
            email: payload.user_email,
            password: data.temp_password,
          });
        } catch (authErr) {
          console.warn('Error al auto-iniciar sesión:', authErr);
        }
      }

      window.location.href = data.redirect_url;
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'Ocurrió un error al simular el pago.');
      setIsSimulating(false);
    }
  };

  if (isLoading || !item) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-white px-4">
        <Loader2 className="w-10 h-10 text-agro-500 animate-spin mb-4" />
        <p className="text-xs text-zinc-400 font-medium">Preparando tu resumen de compra...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col">
      {/* Header Seguro */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <a href="/" className="flex items-center gap-3">
            <div className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0">
              <Image src="/logo.png" alt="Click Agro" fill sizes="32px" className="object-contain" priority />
            </div>
            <span className="text-sm font-black tracking-tight text-zinc-900 dark:text-white">
              ACADEMIA <span className="text-agro-600 dark:text-agro-400">CLICK AGRO</span>
            </span>
          </a>

          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-agro-500" />
            <span className="font-semibold hidden sm:inline">Checkout Seguro 256-bit</span>
          </div>
        </div>
      </header>

      {/* Contenedor Principal */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-14">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al catálogo</span>
        </a>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* COLUMNA IZQUIERDA: DATOS DEL ALUMNO Y CUPÓN (7 columnas) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Paso 1: Datos Personales del Alumno */}
            <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-agro-500 text-white font-bold text-xs flex items-center justify-center">
                  1
                </span>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Datos del Alumno y Acceso al Aula
                </h2>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ingresa tus datos reales. Tu nombre y apellido figurarán en tu perfil de cursada y en tus certificados oficiales emitidos.
              </p>

              {/* Nombre y Apellido */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    Nombre del Alumno *
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ej: Martín"
                    className="w-full px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    Apellido del Alumno *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Ej: Gómez"
                    className="w-full px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                </div>
              </div>

              {/* Teléfono y Correo Electrónico */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej: +54 9 11 1234-5678"
                    className="w-full px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    Para contacto directo, novedades y coordinación de clases.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    Correo Electrónico de Acceso *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ejemplo@correo.com"
                    className="w-full px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">
                    Con este email iniciarás sesión en tu Aula Virtual.
                  </p>
                </div>
              </div>

              {/* Contraseña de acceso al Aula Virtual */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    Contraseña de Acceso al Aula Virtual {currentUserId ? '(Cuenta activa)' : '*'}
                  </label>
                  {hasExistingPassword && password && (
                    <span className="text-[10px] font-semibold text-agro-600 dark:text-agro-400">
                      ✓ Contraseña actual cargada
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={currentUserId ? 'current-password' : 'new-password'}
                    required={!currentUserId}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      currentUserId
                        ? 'Tu cuenta ya tiene contraseña (dejá vacío para mantenerla o escribí una nueva)'
                        : 'Mínimo 6 caracteres'
                    }
                    className="w-full pl-10 pr-11 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-agro-500"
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
                <p className="text-[10px] text-zinc-400 mt-1">
                  {currentUserId && !password
                    ? 'Tu cuenta ya posee una contraseña cifrada en el servidor. Podés dejar este campo vacío para conservarla o ingresar una nueva.'
                    : 'Con tu correo electrónico y esta contraseña podrás ingresar al Campus Virtual y cursar tus programas.'}
                </p>
              </div>
            </div>

            {/* Selección de productos para Combos Flexibles / Promocionales */}
            {isCombo && item?.is_flexible && (
              <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-zinc-900 border-2 border-agro-400/70 dark:border-agro-700/70 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-agro-500 text-white font-bold text-xs flex items-center justify-center">
                      <Layers className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                      Elegí {(Number(item.max_selectable_courses) || 2) === 1
                        ? '1 producto incluido'
                        : `tus ${Number(item.max_selectable_courses) || 2} productos incluidos`}{' '}
                      *
                    </h2>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black ${
                      selectedCourseIds.length === (Number(item.max_selectable_courses) || 2)
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {selectedCourseIds.length} / {Number(item.max_selectable_courses) || 2}{' '}
                    {(Number(item.max_selectable_courses) || 2) === 1 ? 'seleccionado' : 'seleccionados'}
                  </span>
                </div>

                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {(Number(item.max_selectable_courses) || 2) === 1 ? (
                    <>
                      Seleccioná el <strong>producto</strong> que querés llevar al precio promocionado.
                    </>
                  ) : (
                    <>
                      Seleccioná los <strong>{Number(item.max_selectable_courses) || 2} productos</strong> que querés incluir con este combo.
                    </>
                  )}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {availableCourses.map((c) => {
                    const isSelected = selectedCourseIds.includes(c.id);
                    const maxAllowed = Number(item.max_selectable_courses) || 2;
                    const isDisabled = maxAllowed > 1 && !isSelected && selectedCourseIds.length >= maxAllowed;
                    const isAgenda = c.productKind === 'agenda_digital' || c.productKind === 'agenda_fisica';

                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => {
                          setSelectedCourseIds((prev) => {
                            if (maxAllowed === 1) {
                              return isSelected ? [] : [c.id];
                            }
                            return isSelected ? prev.filter((id) => id !== c.id) : [...prev, c.id];
                          });
                          setErrorMsg(null);
                        }}
                        className={`text-left p-3.5 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                          isSelected
                            ? 'border-agro-500 bg-agro-50/70 dark:bg-agro-950/30 ring-2 ring-agro-500/20'
                            : isDisabled
                            ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 opacity-50 cursor-not-allowed'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 hover:border-agro-400'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-agro-500 border-agro-500 text-white'
                              : 'border-zinc-300 dark:border-zinc-600'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0">
                          {isAgenda && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 mb-1">
                              <Calendar className="w-3 h-3" />
                              Agenda AGRO 2027
                            </span>
                          )}
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
                            {c.title}
                          </p>
                          {c.description && (
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                              {c.description}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Datos de envío cuando se selecciona Agenda Física */}
                {selectedCourseIds.includes('agenda_fisica') && (
                  <div className="mt-3 p-4 rounded-2xl border border-amber-300/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 space-y-3">
                    <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                      <Truck className="w-4 h-4 shrink-0" />
                      <h3 className="text-xs font-bold uppercase tracking-wide">
                        Datos de envío para tu Agenda AGRO 2027 Física Impresa
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                          DNI *
                        </label>
                        <input
                          type="text"
                          value={shippingDni}
                          onChange={(e) => setShippingDni(e.target.value)}
                          placeholder="Ej: 32456789"
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                          Código Postal *
                        </label>
                        <input
                          type="text"
                          value={shippingCp}
                          onChange={(e) => setShippingCp(e.target.value)}
                          placeholder="Ej: 2000"
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                          Dirección de entrega (Calle, número, piso/depto) *
                        </label>
                        <input
                          type="text"
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Ej: San Martín 1240, Piso 2"
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                          Ciudad / Localidad *
                        </label>
                        <input
                          type="text"
                          value={shippingCity}
                          onChange={(e) => setShippingCity(e.target.value)}
                          placeholder="Ej: Rosario"
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-zinc-700 dark:text-zinc-300 block mb-1">
                          Provincia *
                        </label>
                        <input
                          type="text"
                          value={shippingProvince}
                          onChange={(e) => setShippingProvince(e.target.value)}
                          placeholder="Ej: Santa Fe"
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Obsequio incluido: Agenda Digital */}
            {isCombo && item?.includes_agenda_digital && (
              <div className="p-5 sm:p-6 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/30 border-2 border-emerald-300/80 dark:border-emerald-700/70 shadow-sm flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-300" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-emerald-900 dark:text-emerald-200">
                      Obsequio incluido: Agenda Digital AGRO 2027
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-600 text-white">
                      Sin cargo
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90 leading-relaxed">
                    Al confirmar tu compra, recibirás automáticamente la <strong>Edición Digital en PDF</strong> en tu correo electrónico de alumno.
                  </p>
                </div>
              </div>
            )}

            {/* Paso 2: Cupón de Descuento */}
            <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center">
                  2
                </span>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  ¿Tienes un cupón de descuento?
                </h2>
              </div>

              <form onSubmit={handleApplyCoupon} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Código promocional (ej: CLICKAGRO20)"
                  className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-agro-500"
                />
                <button
                  type="submit"
                  disabled={isValidatingCoupon || !couponCode.trim()}
                  className="px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white font-bold text-xs transition-colors disabled:opacity-50"
                >
                  {isValidatingCoupon ? 'Validando...' : 'Aplicar'}
                </button>
              </form>

              {appliedCoupon && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-agro-50 dark:bg-agro-950/40 border border-agro-300 dark:border-agro-800 text-xs text-agro-800 dark:text-agro-300 font-semibold animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-agro-600" />
                    <span>
                      ¡Cupón <strong>{appliedCoupon.code}</strong> aplicado con éxito!
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponCode('');
                    }}
                    className="text-[11px] underline text-zinc-500 hover:text-red-500 ml-2"
                  >
                    Quitar
                  </button>
                </div>
              )}

              {couponError && (
                <p className="text-xs text-red-500 font-medium flex items-center gap-1.5 pt-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{couponError}</span>
                </p>
              )}
            </div>

            {/* Garantía de Seguridad */}
            <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3 text-xs text-zinc-500">
              <CreditCard className="w-5 h-5 text-agro-600 dark:text-agro-400 shrink-0" />
              <span>
                Tus pagos son procesados de forma cifrada a través de <strong>Mercado Pago</strong>. Academia Click Agro nunca tiene acceso a los datos de tu tarjeta.
              </span>
            </div>

          </div>

          {/* COLUMNA DERECHA: RESUMEN DEL PEDIDO (5 columnas) */}
          <div className="lg:col-span-5 sticky top-28">
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-7 shadow-xl space-y-6">
              
              <div>
                <span className="text-[10px] font-bold text-agro-600 dark:text-agro-400 uppercase tracking-wider block">
                  Resumen de Inscripción
                </span>
                <h3 className="text-lg font-black text-zinc-950 dark:text-white mt-0.5">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                  {item.description}
                </p>
                {isCombo && item?.includes_agenda_digital && (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-start gap-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      Incluye <strong>Agenda Digital AGRO 2027 de obsequio</strong> (envío automático por email al alumno).
                    </span>
                  </div>
                )}
              </div>

              {/* Desglose de Precios */}
              <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Precio de lista:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                    ${originalPrice.toLocaleString('es-AR')} ARS
                  </span>
                </div>

                {appliedCoupon && (
                  <div className="flex justify-between text-agro-600 dark:text-agro-400 font-bold">
                    <span>Descuento ({appliedCoupon.code}):</span>
                    <span>- ${discountAmount.toLocaleString('es-AR')} ARS</span>
                  </div>
                )}

                <div className="flex justify-between items-baseline pt-3 border-t border-zinc-200 dark:border-zinc-800 text-base">
                  <span className="font-black text-zinc-900 dark:text-white">Total a Pagar:</span>
                  <span className="text-2xl font-black text-agro-600 dark:text-agro-400">
                    ${finalPrice.toLocaleString('es-AR')} <small className="text-xs font-bold text-zinc-400">ARS</small>
                  </span>
                </div>
              </div>

              {/* Cintillo compacto de cuotas con Mercado Pago */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                    <CreditCard className="w-4 h-4 text-agro-600 dark:text-agro-400 shrink-0" />
                    <span>¡Pagá en cuotas con Mercado Pago!</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Elegí tus cuotas con tarjeta de crédito o débito al abonar
                  </p>
                </div>
                <div className="bg-white rounded-lg px-2 py-1 shrink-0 border border-zinc-200/80 shadow-2xs">
                  <img
                    src="/mercadopago-cuotas.png"
                    alt="Mercado Pago"
                    className="h-7 w-auto object-contain"
                  />
                </div>
              </div>

              {/* Mensaje de error general */}
              {errorMsg && (
                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Botón de Pago Principal */}
              <button
                onClick={handleProceedToPayment}
                disabled={isSubmitting || isSimulating}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-agro-500 hover:bg-agro-600 text-white font-bold text-sm sm:text-base shadow-lg shadow-agro-500/25 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wide"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Redirigiendo a Mercado Pago...</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-5 h-5" />
                    <span>PAGAR CON MERCADOPAGO</span>
                  </>
                )}
              </button>

              {canSimulate && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50 text-center space-y-2">
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Herramienta de Prueba (Solo Admin / Desarrollo)
                  </p>
                  <button
                    type="button"
                    onClick={handleSimulatePayment}
                    disabled={isSubmitting || isSimulating}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {isSimulating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Simulando acreditación...</span>
                      </>
                    ) : (
                      <span>Simular pago aprobado</span>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-white px-4">
          <Loader2 className="w-10 h-10 text-agro-500 animate-spin mb-4" />
          <p className="text-xs text-zinc-400 font-medium">Cargando pasarela de pago segura...</p>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
