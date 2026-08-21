import RadarChart from '@/components/RadarChart';
import { FileText, Plus, CheckCircle, AlertTriangle, Cloud, Settings, Save, ArrowRight, Download } from 'lucide-react';
import prisma from '@/lib/db';
import Link from 'next/link';
import { AddDocument, AddObjective, DocumentList, ObjectiveList, RunAIAnalysis } from '@/components/AnalysisActions';

export default async function AnalysisView() {
  // Fetch real data from DB
  const company = await prisma.company.findFirst();
  const activeCase = await prisma.case.findFirst({
    include: {
      results: {
        include: { dimension: true }
      },
      documents: true,
      objectives: true
    },
    orderBy: { createdAt: 'desc' }
  });

  const hasResults = activeCase && activeCase.results.length > 0;

  let radarLabels: string[] = [];
  let radarActual: number[] = [];
  let radarTarget: number[] = [];
  let globalScore = 0;
  let gaps: any[] = [];

  if (hasResults) {
    radarLabels = activeCase.results.map(r => r.dimension.name);
    radarActual = activeCase.results.map(r => Number(r.score.toFixed(1)));
    radarTarget = activeCase.results.map(r => Number(r.targetScore.toFixed(1)));
    
    globalScore = radarActual.reduce((a, b) => a + b, 0) / radarActual.length;
    
    gaps = activeCase.results.filter(r => r.gap > 0).sort((a,b) => b.gap - a.gap);
  }

  return (
    <div className="flex gap-4 min-h-[calc(100vh-140px)]">
      {/* Left Column: Sidebar-ish context */}
      <div className="w-64 flex flex-col gap-4">
        {/* Fuentes de info */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-md shadow-sm">
          <div className="bg-[#EDF2F7] border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
            Fuentes de Información
          </div>
          <DocumentList documents={activeCase?.documents || []} />
          <div className="px-2 pb-2 mt-2">
            {activeCase && <AddDocument caseId={activeCase.id} />}
          </div>
        </div>

        {/* Objetivos */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-md shadow-sm flex-1">
          <div className="bg-[#EDF2F7] border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
            Objetivos Estratégicos
          </div>
          <ObjectiveList objectives={activeCase?.objectives || []} />
           <div className="px-2 pb-2 mt-auto">
             {activeCase && <AddObjective caseId={activeCase.id} />}
           </div>
        </div>
      </div>

      {/* Middle Column: Visualizations */}
      <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
        
        {/* Main Chart Card */}
        <div className="bg-white border border-slate-200 rounded-md shadow-sm">
           <div className="bg-[#EDF2F7] border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Resumen del Análisis por Dimensiones</h2>
              <div className="flex gap-1">
                 <button className="p-1 text-slate-400 hover:text-slate-600"><Settings className="w-4 h-4" /></button>
              </div>
           </div>
           
           <div className="p-6">
              {/* Radar Area */}
              <div className="flex flex-col md:flex-row gap-6 items-center">
                 <div className="w-full relative bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 flex flex-col">
                    <h3 className="text-xs font-bold text-slate-600 mb-2">Madurez Organizacional Actual</h3>
                    
                    {!hasResults ? (
                      <div className="h-[250px] w-full flex flex-col items-center justify-center text-center">
                        <p className="text-slate-500 mb-4 text-sm">Aún no hay resultados para este caso.</p>
                        {activeCase && (
                          <Link href={`/cases/${activeCase.id}/evaluate`} className="bg-[#598E4B] hover:bg-green-700 text-white font-medium py-2 px-4 rounded text-sm transition-colors">
                            Ir a llenar Evaluación
                          </Link>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="h-[250px] w-full flex items-center justify-center">
                           <RadarChart labels={radarLabels} actualData={radarActual} targetData={radarTarget} />
                        </div>
                        {/* Floating score badge */}
                        <div className="absolute top-4 right-4 bg-[#2A3F6B] text-white px-3 py-1.5 rounded-sm shadow-md text-right">
                           <div className="text-[10px] opacity-80">Madurez Global:</div>
                           <div className="font-bold text-lg leading-none">{globalScore.toFixed(1)} / 5</div>
                        </div>
                      </>
                    )}
                 </div>
              </div>

              {hasResults && (
                <div className="w-full mt-6">
                    <h3 className="text-xs font-bold text-slate-600 mb-4">Brechas Analizadas (Gaps)</h3>
                    <table className="w-full text-xs text-left border-collapse border border-slate-200 rounded-md overflow-hidden">
                       <thead className="bg-[#2A3F6B] text-white">
                          <tr>
                             <th className="px-3 py-2 border border-[#3E5685]">DIMENSIÓN</th>
                             <th className="px-3 py-2 border border-[#3E5685] text-center">Score Actual</th>
                             <th className="px-3 py-2 border border-[#3E5685] text-center">Meta Ideal</th>
                             <th className="px-3 py-2 border border-[#3E5685] text-center">Brecha Detectada</th>
                          </tr>
                       </thead>
                       <tbody className="bg-white">
                          {activeCase.results.map((r) => (
                            <tr key={r.id} className="border-b border-slate-200 hover:bg-slate-50">
                               <td className="px-3 py-2 font-medium">{r.dimension.name}</td>
                               <td className="px-3 py-2 text-center text-slate-600">{r.score.toFixed(1)}</td>
                               <td className="px-3 py-2 text-center text-slate-400">{r.targetScore.toFixed(1)}</td>
                               <td className={`px-3 py-2 text-center font-bold ${r.gap >= 2 ? 'text-red-600' : (r.gap > 0 ? 'text-orange-500' : 'text-emerald-600')}`}>
                                 {r.gap > 0 ? `+${r.gap.toFixed(1)}` : 'Óptimo'}
                               </td>
                            </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              )}
           </div>
        </div>
      </div>

      {/* Right Column: Actions & Gaps */}
      <div className="w-64 flex flex-col gap-4">
        {/* Brechas */}
        <div className="bg-[#F8FAFC] border border-slate-200 rounded-md shadow-sm flex-1">
          <div className="bg-[#EDF2F7] border-b border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
            Resumen del Análisis
          </div>
          <div className="p-3">
             <div className="flex items-center gap-1 text-xs font-bold text-red-600 mb-2">
                <AlertTriangle className="w-4 h-4" /> Principales Gaps
             </div>
             
             {!hasResults ? (
                <p className="text-xs text-slate-400 italic">No calculado.</p>
             ) : (
                <ul className="space-y-1 text-xs text-slate-700">
                  {gaps.slice(0,4).map(gap => (
                    <li key={gap.id} className="flex gap-2 items-start py-1">
                       <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0"></div>
                       <span>{gap.dimension.name} (Brecha: {gap.gap.toFixed(1)})</span>
                    </li>
                  ))}
                  {gaps.length === 0 && <span className="text-slate-500">Ninguna brecha. Todo óptimo.</span>}
                </ul>
             )}
          </div>
          
          <div className="p-3 border-t border-slate-200 bg-white mt-auto">
             <div className="text-xs font-bold text-slate-600 mb-2">Notas del Consultor</div>
              <div className="bg-slate-50 border border-slate-200 p-2 rounded text-xs text-slate-600 italic">
               <ul className="list-disc pl-4 space-y-1">
                 <li>Evaluar la matriz de riesgos basada en documentos subidos.</li>
                {gaps.length > 0 && <li>Priorizar el cierre de brechas en {gaps[0].dimension.name}.</li>}
                {activeCase?.objectives.some(o => !o.isCompleted) && <li>Pendiente: {activeCase.objectives.find(o => !o.isCompleted)?.description}</li>}
                <li className="text-blue-600 font-bold">Análisis cruzado con marco legal vigente activado.</li>
               </ul>
             </div>
          </div>
        </div>

        {/* Global Actions */}
        <div className="space-y-2">
          {activeCase && (
            <>
              <RunAIAnalysis caseId={activeCase.id} status={activeCase.aiStatus} />
              
              {activeCase.aiStatus === 'COMPLETED' && (
                <div className="bg-gradient-to-br from-white to-blue-50 border border-blue-200 rounded-lg p-4 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-500">
                   <div className="flex items-center gap-2 text-xs font-bold text-blue-800 mb-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                      RECOMENDACIÓN ESTRATÉGICA
                   </div>
                   <div className="text-xs font-black text-slate-800 mb-1 leading-tight uppercase">
                      Marco Sugerido: {activeCase.recommendedFrameworks}
                   </div>
                   <p className="text-[11px] text-slate-600 leading-relaxed italic border-l-2 border-blue-300 pl-2">
                      "{activeCase.aiRecommendation}"
                   </p>
                </div>
              )}

              <Link href={`/cases/${activeCase.id}/evaluate`} className="w-full block text-center bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold py-2.5 rounded transition-all shadow-sm">
                 Actualizar Evaluación Manual
              </Link>
            </>
          )}
           <Link href="/roadmap" className="w-full bg-[#598E4B] hover:bg-green-700 text-white font-medium py-2.5 rounded transition-all shadow-sm flex items-center justify-center gap-2 text-sm">
              <Download className="w-4 h-4" /> Ver Roadmap & PDF
           </Link>
        </div>
      </div>
    </div>
  );
}
