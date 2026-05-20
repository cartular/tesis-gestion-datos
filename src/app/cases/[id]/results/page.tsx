import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { ArrowLeft, Target, AlertTriangle, Lightbulb, GitMerge } from 'lucide-react';
import Link from 'next/link';

export default async function AssessmentResultsPage({ params }: { params: { id: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.id },
    include: {
      company: true,
      results: { include: { dimension: true } },
      gaps: { include: { dimension: true } },
      recommendations: { include: { dimension: true } },
      roadmapItems: true
    }
  });

  if (!caseData || caseData.status !== 'COMPLETED') {
    return notFound();
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Navigation */}
      <div>
        <Link href={`/companies/${caseData.companyId}`} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Volver al perfil de {caseData.company.name}
        </Link>
      </div>

      {/* Header Dashboard */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl flex items-start justify-between">
        <div>
          <p className="text-blue-200 text-sm font-medium mb-1">Resultados de la Evaluación</p>
          <h1 className="text-3xl font-bold mb-2">{caseData.title}</h1>
          <p className="text-blue-100 text-sm">{caseData.company.name}</p>
        </div>
        <div className="text-right">
          <div className="text-4xl font-black text-white">{caseData.globalScore?.toFixed(1)}</div>
          <div className="text-blue-200 text-xs mt-1 font-bold tracking-widest uppercase">Score Global / 5.0</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* GAP Analysis */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
            <AlertTriangle className="w-5 h-5 text-orange-500" />
            Análisis de Brechas (GAP)
          </h2>
          <div className="space-y-3">
            {caseData.gaps.map(gap => (
              <div key={gap.id} className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{gap.dimension?.name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold text-white ${
                    gap.severity === 'CRITICAL' ? 'bg-red-500' :
                    gap.severity === 'HIGH' ? 'bg-orange-500' : 'bg-yellow-500'
                  }`}>
                    {gap.severity}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-800 text-sm">{gap.title}</h3>
                <p className="text-xs text-slate-600 mt-1">{gap.description}</p>
              </div>
            ))}
            {caseData.gaps.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-4">No se detectaron brechas significativas.</p>
            )}
          </div>
        </div>

        {/* AI Recommendations */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            Recomendaciones de IA
          </h2>
          <div className="space-y-4">
            {caseData.recommendations.map(rec => (
              <div key={rec.id} className="p-4 bg-blue-50/50 border border-blue-100 rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-bold text-blue-900 text-sm flex-1 pr-3">{rec.title}</h3>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap ${
                    rec.term === 'QUICK_WINS' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {rec.term === 'QUICK_WINS' ? 'Quick Win' : 'Largo Plazo'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 whitespace-pre-line">{rec.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Roadmap */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
          <GitMerge className="w-5 h-5 text-indigo-500" />
          Roadmap Estratégico Generado
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="px-4 py-3 text-left font-semibold">Fase</th>
                <th className="px-4 py-3 text-left font-semibold">Iniciativa</th>
                <th className="px-4 py-3 text-left font-semibold">Impacto</th>
              </tr>
            </thead>
            <tbody>
              {caseData.roadmapItems.sort((a, b) => a.order - b.order).map(item => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">{item.timeframe}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{item.title}</div>
                    <div className="text-xs text-slate-500">{item.description}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.expectedResult}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
