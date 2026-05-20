import { User, Bell, Building2, Activity } from 'lucide-react';
import prisma from '@/lib/db';

export default async function Topbar() {
  const activeCase = await prisma.case.findFirst({
    include: { results: true, company: true },
    orderBy: { createdAt: 'desc' }
  });

  const companyName = activeCase?.company?.name || 'Sin empresa seleccionada';
  let globalScore = 0;
  if (activeCase && activeCase.results.length > 0) {
    globalScore = activeCase.results.reduce((acc, r) => acc + r.score, 0) / activeCase.results.length;
  }

  const getMaturityLabel = (score: number) => {
    if (score < 1.5) return { label: 'Inicial', color: 'bg-red-100 text-red-700 border-red-200' };
    if (score < 2.5) return { label: 'Repetible', color: 'bg-orange-100 text-orange-700 border-orange-200' };
    if (score < 3.5) return { label: 'Definido', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' };
    if (score < 4.5) return { label: 'Gestionado', color: 'bg-blue-100 text-blue-700 border-blue-200' };
    return { label: 'Optimizado', color: 'bg-green-100 text-green-700 border-green-200' };
  };

  const maturity = getMaturityLabel(globalScore);

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 shadow-sm z-10">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-slate-500">
          <Building2 className="w-4 h-4" />
          <span className="text-sm font-semibold text-slate-700">{companyName}</span>
        </div>
        {activeCase && (
          <>
            <span className="text-slate-300">/</span>
            <span className="text-sm text-slate-500 truncate max-w-xs">{activeCase.title}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        {globalScore > 0 && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${maturity.color}`}>
            <Activity className="w-3.5 h-3.5" />
            Madurez: {globalScore.toFixed(1)}/5 — {maturity.label}
          </div>
        )}
        <button className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors relative">
          <Bell className="w-4 h-4" />
        </button>
        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center shadow-sm">
          <User className="w-4.5 h-4.5 text-white" />
        </div>
      </div>
    </header>
  );
}
