'use client';

import { useState } from 'react';
import { submitAssessment } from '@/app/actions/assessment';
import { ArrowLeft, ArrowRight, CheckCircle, ChevronRight, Save, ShieldAlert, FileText, Activity, Users, LayoutGrid } from 'lucide-react';
import Link from 'next/link';

export default function EvaluateWizard({ company, caseData, dimensions }: { company: any, caseData: any, dimensions: any[] }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const isLastStep = currentStep === dimensions.length - 1;
  const currentDimension = dimensions[currentStep];

  const ICONS = [ShieldAlert, FileText, Activity, Users, LayoutGrid, CheckCircle];

  // Agrupamos preguntas por domainName (Indicador)
  const groupedQuestions = currentDimension.questions.reduce((acc: any, q: any) => {
    if (!acc[q.domainName]) acc[q.domainName] = [];
    acc[q.domainName].push(q);
    return acc;
  }, {});

  return (
    <div className="flex flex-col md:flex-row gap-6 max-w-7xl mx-auto items-start">
      
      {/* Sidebar - Navegación */}
      <div className="w-full md:w-64 shrink-0 bg-white border border-slate-200 rounded-xl shadow-sm p-4 sticky top-6">
        <h3 className="font-bold text-slate-800 mb-4 px-2">Dimensiones</h3>
        <ul className="space-y-1">
          {dimensions.map((dim, idx) => {
            const Icon = ICONS[idx % ICONS.length];
            const isActive = currentStep === idx;
            const isPast = currentStep > idx;
            return (
              <li key={dim.id}>
                <button
                  type="button"
                  onClick={() => setCurrentStep(idx)}
                  className={`w-full text-left flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive 
                      ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                      : isPast 
                        ? 'text-slate-600 hover:bg-slate-50' 
                        : 'text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{dim.name}</span>
                  </div>
                  {isPast && !isActive && <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-8 pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-500 font-medium">Progreso</p>
          <div className="w-full bg-slate-100 rounded-full h-2 mt-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
              style={{ width: `${((currentStep + 1) / dimensions.length) * 100}%` }}
            ></div>
          </div>
          <p className="text-[10px] text-right mt-1 text-slate-400">Paso {currentStep + 1} de {dimensions.length}</p>
        </div>
      </div>

      {/* Main Content - Form */}
      <div className="flex-1 w-full bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-50 border-b border-slate-100 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-600 mb-1">
              Dimensión {currentStep + 1}
            </div>
            <h2 className="text-xl font-bold text-slate-800">{currentDimension.name}</h2>
          </div>
          <Link href={`/companies/${company.id}/cases`} className="text-sm font-medium text-slate-500 hover:text-slate-700">
            Guardar y Salir
          </Link>
        </div>

        {/* Formulario */}
        <form 
          action={async (formData) => {
            setLoading(true);
            try {
              await submitAssessment(company.id, caseData.id, formData);
            } catch (error) {
              console.error(error);
              setLoading(false);
            }
          }}
        >
          {/* Ocultamos las secciones que no son la actual, pero las dejamos en el DOM para que el form mande todo */}
          {dimensions.map((dim, idx) => {
            const isVisible = currentStep === idx;
            const dimQuestionsByDomain = dim.questions.reduce((acc: any, q: any) => {
              if (!acc[q.domainName]) acc[q.domainName] = [];
              acc[q.domainName].push(q);
              return acc;
            }, {});

            return (
              <div key={dim.id} className={`${isVisible ? 'block' : 'hidden'} p-6 space-y-10`}>
                
                {Object.entries(dimQuestionsByDomain).map(([domainName, questions]: [string, any]) => (
                  <div key={domainName} className="space-y-6">
                    <h3 className="font-bold text-lg text-slate-800 border-b border-slate-200 pb-2 flex items-center gap-2">
                      <span className="w-1.5 h-5 bg-indigo-500 rounded-full inline-block"></span>
                      {domainName}
                    </h3>
                    
                    <div className="space-y-6">
                      {questions.map((q: any) => (
                        <div key={q.id} className="bg-slate-50 rounded-xl p-5 border border-slate-200 shadow-sm">
                          
                          <div className="flex items-start justify-between gap-4 mb-4">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[10px] font-bold tracking-wide uppercase">
                                  {q.criterionType || 'PREGUNTA'}
                                </span>
                              </div>
                              <p className="font-semibold text-slate-800 text-sm md:text-base leading-snug">
                                {q.text}
                              </p>
                              <p className="text-xs text-slate-500 mt-1.5 font-medium">
                                {q.description}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-4 pt-4 border-t border-slate-200">
                            {/* Puntaje */}
                            <div className="lg:col-span-5">
                              <label className="block text-xs font-bold text-slate-600 mb-2 uppercase tracking-wide">Puntaje / Respuesta</label>
                              <select 
                                name={`q_${q.id}_score`} 
                                required 
                                className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Seleccionar respuesta...</option>
                                <option value="0">0 - No existe / No (0)</option>
                                <option value="1">1 - Existe informalmente (1)</option>
                                <option value="2">2 - Existe parcialmente (2)</option>
                                <option value="3">3 - Está formalizada (3)</option>
                                <option value="4">4 - Medida con métricas (4)</option>
                                <option value="5">5 - Optimizada / Sí (5)</option>
                              </select>
                            </div>

                            {/* Evidencia */}
                            <div className="lg:col-span-7">
                              <label className="block text-xs font-bold text-slate-600 mb-2 uppercase tracking-wide">Evidencia / Justificación (Requerido)</label>
                              <textarea 
                                name={`q_${q.id}_evidence`} 
                                required
                                rows={2}
                                placeholder="Link al documento, nombre del reporte, o justificación concreta..."
                                className="w-full border border-slate-300 rounded-lg p-2 text-sm resize-none outline-none focus:ring-2 focus:ring-blue-500"
                              ></textarea>
                            </div>
                          </div>

                        </div>
                      ))}
                    </div>
                  </div>
                ))}

              </div>
            );
          })}

          {/* Footer Controls */}
          <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              disabled={currentStep === 0 || loading}
              onClick={() => setCurrentStep(prev => prev - 1)}
              className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" /> Anterior
            </button>

            {isLastStep ? (
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white hover:bg-green-700 rounded-lg font-bold transition-all shadow-sm disabled:opacity-70"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4" />
                )}
                Finalizar Evaluación
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCurrentStep(prev => prev + 1)}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg font-bold transition-all shadow-sm"
              >
                Siguiente Dimensión <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

        </form>

      </div>
    </div>
  );
}
