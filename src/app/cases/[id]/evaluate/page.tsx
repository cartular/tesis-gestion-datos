import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { submitAssessment } from '@/app/actions/assessment';
import { ClipboardList, ArrowLeft, Save, CheckCircle, Info } from 'lucide-react';
import Link from 'next/link';

export default async function EvaluateCasePage({ params }: { params: { id: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.id },
    include: { company: true }
  });

  if (!caseData) return notFound();

  // Load global dimensions
  const dimensions = await prisma.dimension.findMany({
    include: { questions: { orderBy: { order: 'asc' } } },
    orderBy: { name: 'asc' }
  });

  // Also fetch any existing answers to pre-fill the form
  const existingResponses = await prisma.assessmentResponse.findMany({
    where: { caseId: caseData.id }
  });

  const responseMap = new Map();
  for (const resp of existingResponses) {
    responseMap.set(resp.questionId, resp);
  }

  // Next.js 13 Server Actions support directly binding the caseId
  const submitWithId = submitAssessment.bind(null, caseData.id);

  const totalQuestions = dimensions.reduce((sum, d) => sum + d.questions.length, 0);
  const answeredQuestions = existingResponses.length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Link href="/cases" className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
            <ClipboardList className="w-8 h-8 text-blue-600" />
            Cuestionario de Madurez
          </h1>
          <p className="text-sm text-slate-500 font-medium">
            Evaluando a <span className="font-bold text-slate-700">{caseData.company.name}</span> — <span className="font-bold text-slate-700">{caseData.title}</span>
          </p>
        </div>
      </div>

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Evaluación en Progreso</p>
            <h2 className="text-2xl font-bold mb-3">{caseData.title}</h2>
            <p className="text-blue-100 text-sm">Completa el cuestionario para obtener un análisis detallado de la madurez organizacional.</p>
          </div>
          <div className="text-right bg-white/10 rounded-xl p-4 min-w-[120px] text-center">
            <div className="text-3xl font-black text-white">{dimensions.length}</div>
            <div className="text-blue-200 text-xs mt-1">Dimensiones</div>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-5 bg-white/10 backdrop-blur-sm rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold">Progreso</span>
            <span className="text-sm font-bold">{answeredQuestions} de {totalQuestions} preguntas</span>
          </div>
          <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-400 transition-all duration-500 rounded-full"
              style={{ width: `${totalQuestions > 0 ? (answeredQuestions / totalQuestions) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Maturity Scale Reference */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-600" />
          Escala de Madurez (Guía de Referencia)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {[
            { level: '1 - Inicial', desc: 'Prácticas ad hoc o inexistentes. Sin procesos formales, dependiente del esfuerzo heroico individual.' },
            { level: '2 - Repetible', desc: 'Prácticas emergentes. Los procesos se repiten por costumbre, pero no están formalmente estandarizados.' },
            { level: '3 - Definido', desc: 'Prácticas estandarizadas. Los procesos están formalmente definidos, documentados y comunicados.' },
            { level: '4 - Gestionado', desc: 'Prácticas medidas. Se utilizan métricas y KPIs para monitorear y controlar el rendimiento de los procesos.' },
            { level: '5 - Optimizado', desc: 'Prácticas en mejora continua. Procesos automatizados enfocados en la innovación y eficiencia proactiva.' }
          ].map(lvl => (
            <div key={lvl.level} className="bg-slate-50 p-3 rounded-lg border border-slate-100">
              <div className="text-xs font-bold text-slate-800 mb-1">{lvl.level}</div>
              <div className="text-[11px] text-slate-600 leading-snug">{lvl.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Form */}
      <form action={submitWithId} className="space-y-5">
        
        {/* Context Input for AI */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden p-6 mb-6">
          <div className="flex items-start gap-3 mb-2">
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Contexto Corporativo para la IA (Opcional)</h2>
              <p className="text-sm text-slate-500">Pega aquí extractos de políticas, leyes u organigramas. La IA lo usará para generar recomendaciones personalizadas.</p>
            </div>
          </div>
          <textarea
            name="corporate_context"
            className="w-full mt-4 h-32 border border-slate-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-purple-600 focus:border-purple-600 resize-y"
            placeholder="Ej: El equipo de TI consta de 5 personas. Según el organigrama, el rol de seguridad reporta al CTO. Nos rige la Ley de Protección de Datos Personales 25.326..."
          ></textarea>
        </div>

        {dimensions.map((dim, dimIdx) => {
          if (dim.questions.length === 0) return null;

          const dimAnswered = dim.questions.filter(q => responseMap.has(q.id)).length;
          const dimProgress = Math.round((dimAnswered / dim.questions.length) * 100);

          return (
            <div key={dim.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              {/* Dimension Header */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-slate-200 px-6 py-5">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">Dimensión {dimIdx + 1}: {dim.name}</h2>
                    {dim.description && <p className="text-sm text-slate-600 mt-1">{dim.description}</p>}
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                      <CheckCircle className="w-3 h-3" />
                      {dimAnswered}/{dim.questions.length}
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-500 rounded-full"
                    style={{ width: `${dimProgress}%` }}
                  />
                </div>
              </div>

              {/* Questions */}
              <div className="divide-y divide-slate-100">
                {dim.questions.map((q, qIndex) => {
                  const existing = responseMap.get(q.id);
                  const isAnswered = existing !== undefined;

                  return (
                    <div key={q.id} className={`p-6 hover:bg-slate-50 transition-colors ${isAnswered ? 'bg-green-50/30' : ''}`}>
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {qIndex + 1}
                        </div>
                        <div className="flex-1">
                          <p className="text-slate-800 font-semibold">{q.text}</p>
                          {q.description && (
                            <p className="text-sm text-slate-500 mt-1 leading-relaxed">{q.description}</p>
                          )}
                        </div>
                        {isAnswered && (
                          <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-4 ml-9">
                        <div>
                          <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 block">Nivel de Madurez</label>
                          <select
                            name={`q_${q.id}_score`}
                            defaultValue={existing?.score || ''}
                            required
                            className="w-full bg-white border border-slate-300 text-slate-800 text-sm rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 block p-3 transition-all"
                          >
                            <option value="">-- Seleccionar --</option>
                            <option value="1">1 - Inicial / Ad Hoc</option>
                            <option value="2">2 - Repetible</option>
                            <option value="3">3 - Definido</option>
                            <option value="4">4 - Gestionado</option>
                            <option value="5">5 - Optimizado</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2 block">Evidencia / Notas Previas</label>
                          <textarea
                            name={`q_${q.id}_evidence`}
                            defaultValue={existing?.evidence || ''}
                            className="w-full text-sm border border-slate-300 bg-white rounded-lg p-3 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 h-[42px] resize-none transition-all"
                            placeholder="Ej. Acta de comité, reportes..."
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Submit Button */}
        <div className="flex justify-end pt-6 sticky bottom-6 z-10">
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all"
          >
            <Save className="w-5 h-5" />
            Procesar y Ver Resultados
          </button>
        </div>
      </form>
    </div>
  );
}
