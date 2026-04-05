import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { submitAssessment } from '@/app/actions/assessment';
import { ClipboardList, ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';

export default async function EvaluateCasePage({ params }: { params: { id: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.id },
    include: {
      company: true,
      framework: {
        include: {
          dimensions: {
            include: {
              questions: true
            }
          }
        }
      }
    }
  });

  if (!caseData) return notFound();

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

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto mt-4 px-2 pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/cases" className="p-2 border border-slate-300 rounded shadow-sm hover:bg-slate-50 transition-colors bg-white">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-[#3872C4]" /> 
              Cuestionario de Madurez
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Evaluando a <span className="font-bold">{caseData.company.name}</span> según {caseData.framework.name}
            </p>
          </div>
        </div>
      </div>

      <form action={submitWithId} className="space-y-8">
        {caseData.framework.dimensions.map((dim) => {
          if (dim.questions.length === 0) return null; // Skip empty dimensions

          return (
            <div key={dim.id} className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
              <div className="bg-[#EDF2F7] border-b border-slate-200 px-6 py-4">
                <h2 className="text-lg font-bold text-[#2A3F6B]">{dim.name}</h2>
                <p className="text-sm text-slate-600">{dim.description}</p>
              </div>

              <div className="divide-y divide-slate-100">
                {dim.questions.map((q, index) => {
                  const existing = responseMap.get(q.id);
                  return (
                    <div key={q.id} className="p-6 hover:bg-slate-50 transition-colors">
                      <p className="text-slate-800 font-medium mb-3">
                        <span className="text-[#3872C4] font-bold mr-2">{index + 1}.</span> 
                        {q.text}
                      </p>
                      
                      <div className="flex flex-col md:flex-row gap-6">
                        <div className="flex-1 max-w-sm">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">Nivel de Madurez (1 al 5)</label>
                          <select 
                            name={`q_${q.id}_score`} 
                            defaultValue={existing?.score}
                            required
                            className="w-full bg-slate-50 border border-slate-300 text-slate-800 text-sm rounded focus:ring-[#3872C4] focus:border-[#3872C4] block p-2.5"
                          >
                            <option value="">-- Seleccionar --</option>
                            <option value="1">1 - Inicial / Ad Hoc</option>
                            <option value="2">2 - Repetible</option>
                            <option value="3">3 - Definido</option>
                            <option value="4">4 - Gestionado</option>
                            <option value="5">5 - Optimizado</option>
                          </select>
                        </div>
                        <div className="flex-1">
                          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">Evidencia / Notas Previas</label>
                          <textarea 
                            name={`q_${q.id}_evidence`}
                            defaultValue={existing?.evidence || ''}
                            className="w-full text-sm border border-slate-300 bg-slate-50 rounded p-2 focus:ring-[#3872C4] focus:border-[#3872C4] h-[42px] resize-none"
                            placeholder="Ej. Acta de comité, reportes manuales..."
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

        <div className="flex justify-end pt-4 sticky bottom-6 z-10">
          <button type="submit" className="bg-[#598E4B] hover:bg-green-700 text-white font-bold py-3 px-8 rounded-lg shadow-lg flex items-center gap-2 transition-all transform hover:-translate-y-1">
            <Save className="w-5 h-5" /> 
            Procesar y Ver Resultados
          </button>
        </div>
      </form>
    </div>
  );
}
