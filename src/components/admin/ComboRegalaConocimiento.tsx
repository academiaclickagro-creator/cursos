import React, { useState, useEffect } from 'react';

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  is_published: boolean;
}

interface ComboData {
  id: string;
  title: string;
  description: string;
  isFlexible: boolean;
  maxSelectableCourses: number;
  includesAgenda: boolean;
}

const ComboRegalaConocimiento = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [comboData, setComboData] = useState<ComboData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ID y posibles SLUGs del combo "Regala Conocimiento"
  const comboId = 'regala-conocimiento';
  const possibleComboIds = ['regala-conocimiento', 'combo-regala-conocimiento', 'regala-conocimiento-combo'];

  useEffect(() => {
    fetchComboCourses();
  }, []);

  const fetchComboCourses = async () => {
    try {
      let data = null;
      let foundCombo = false;
      
      // Intentamos obtener los cursos específicos habilitados para este combo
      // Probamos todos los posibles IDs/SLUGs del combo
      for (const id of possibleComboIds) {
        const response = await fetch(`/api/admin/combos/${id}/courses`);
        const result = await response.json();
        
        if (result.success && result.availableCourses.length > 0) {
          data = result;
          foundCombo = true;
          break;
        }
      }
      
      if (foundCombo && data) {
        setCourses(data.availableCourses);
        setComboData({
          id: data.combo.id,
          title: data.combo.title,
          description: data.combo.description,
          isFlexible: data.isFlexible,
          maxSelectableCourses: data.maxSelectableCourses,
          includesAgenda: data.includesAgenda,
        });
      } else {
        // Si no encontramos el combo con ninguno de los IDs esperados
        setError('El combo "Regala Conocimiento" debe ser configurado en el panel de administración con los 5 cursos habilitados. Por favor, verifica que el combo exista y tenga cursos asociados.');
      }
    } catch (err) {
      setError('Error de conexión al cargar el combo');
    } finally {
      setLoading(false);
    }
  };

  const handleCourseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedCourse(e.target.value);
  };

  const getSelectedCourseData = () => {
    return courses.find(course => course.id === selectedCourse);
  };

  const getComboTitle = () => {
    return comboData?.title || 'Combo Regala Conocimiento';
  };

  const getComboDescription = () => {
    return comboData?.description || 'Elige 1 curso de los disponibles para este combo + la agenda digital AGRO 2027';
  };

  const calculateComboPrice = () => {
    const selectedCourseData = getSelectedCourseData();
    const agendaPrice = 2990; // Precio de la agenda digital
    const coursePrice = selectedCourseData?.price || 0;
    return coursePrice + agendaPrice;
  };

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Combo Regala Conocimiento</h1>
          <p className="text-gray-600 mt-2">
            Selecciona 1 curso de la lista exclusiva habilitada + la agenda digital AGRO 2027
          </p>
        </div>
        {!loading && !error && (
          <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
            {courses.length} Cursos disponibles
          </span>
        )}
      </div>

      <div className="space-y-6">
        {/* Selección de curso */}
        <div className="border border-gray-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">1. {getComboTitle()}</h2>
          
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          ) : (
            <div>
              <select
                value={selectedCourse}
                onChange={handleCourseChange}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">-- Selecciona un curso --</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title} - ${course.price.toLocaleString('es-AR')}
                  </option>
                ))}
              </select>
              
              {selectedCourse && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h3 className="font-semibold text-blue-800 mb-2">
                    {getSelectedCourseData()?.title}
                  </h3>
                  <p className="text-blue-700 text-sm">
                    {getSelectedCourseData()?.description}
                  </p>
                  <p className="text-blue-800 font-medium mt-2">
                    Precio del curso: ${getSelectedCourseData()?.price?.toLocaleString('es-AR')}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Agenda digital (siempre incluida) */}
        <div className="border border-green-200 rounded-lg p-6 bg-green-50">
          <h2 className="text-xl font-semibold text-green-800 mb-4">2. Agenda Digital AGRO 2027</h2>
          <div className="flex items-start space-x-4">
            <div className="flex-shrink-0">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-green-800">AGRO 2027 — Edición Digital</h3>
              <p className="text-green-700 text-sm mt-1">
                Versión digital interactiva en PDF enviada automáticamente a tu email.
              </p>
              <p className="text-green-800 font-medium mt-2">
                Precio: $2.990
              </p>
            </div>
          </div>
        </div>

        {/* Resumen del combo */}
        {selectedCourse && (
          <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Resumen del Combo</h2>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Curso seleccionado:</span>
                <span className="font-medium">${getSelectedCourseData()?.price?.toLocaleString('es-AR')}</span>
              </div>
              <div className="flex justify-between">
                <span>Agenda Digital AGRO 2027:</span>
                <span className="font-medium">$2.990</span>
              </div>
              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between text-lg font-bold text-blue-600">
                  <span>Total del combo:</span>
                  <span>${calculateComboPrice().toLocaleString('es-AR')}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  Ahorro vs. comprar por separado: ${(getSelectedCourseData()?.price || 0 + 2990 - calculateComboPrice()).toLocaleString('es-AR')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Información adicional */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-semibold text-blue-800 mb-2">¿Qué incluye el combo?</h3>
          <ul className="text-blue-700 text-sm space-y-1">
            <li>• Acceso completo al curso elegido de por vida</li>
            <li>• Certificado de finalización</li>
            <li>• Agenda Digital AGRO 2027 interactiva</li>
            <li>• Soporte exclusivo para combo</li>
            <li>• Actualizaciones permanentes</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ComboRegalaConocimiento;