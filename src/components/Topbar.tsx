import { User, Bell, Menu, LayoutTemplate, Briefcase, FileText } from 'lucide-react';
import Link from 'next/link';
import prisma from '@/lib/db';

export default async function Topbar() {
  const activeCase = await prisma.case.findFirst({
    include: { results: true, company: true },
    orderBy: { createdAt: 'desc' }
  });

  const companyName = activeCase?.company?.name || 'Empresa No Seleccionada';
  
  let globalScore = 0;
  if (activeCase && activeCase.results.length > 0) {
    globalScore = activeCase.results.reduce((acc, curr) => acc + curr.score, 0) / activeCase.results.length;
  }

  return (
    <header className="flex flex-col bg-[#2A3F6B] text-white">
      {/* ... upper nav ... */}
      <div className="h-14 flex items-center justify-between px-6 border-b border-white/10">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 font-semibold text-lg text-white">
            <LayoutTemplate className="w-6 h-6 text-blue-300" />
            Consultora NEXUS
          </div>
          <nav className="hidden md:flex items-center text-sm font-medium text-slate-300 gap-6 ml-4">
            <Link href="/cases" className="hover:text-white transition-colors">Resumen</Link>
            <Link href="/" className="text-white border-b-2 border-primary py-4">Análisis</Link>
            <Link href="/roadmap" className="hover:text-white transition-colors">Roadmap</Link>
          </nav>
        </div>
        

        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-white/10 rounded-md transition-colors text-slate-300 hover:text-white">
            <Bell className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
              <User className="w-4 h-4 text-white" />
             </div>
          </div>
          <Link href="/cases" className="hidden md:flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors ml-2">
            Volver a Proyectos
          </Link>
        </div>
      </div>

      {/* Ribbon */}
      <div className="bg-[#E4E9F2] text-slate-800 h-16 flex items-center justify-between px-6 shadow-sm border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#3872C4] text-white rounded-full flex items-center justify-center">
             <User className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-[#2A3F6B]">Centro de Análisis</h1>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-600 font-medium">
          <div className="flex gap-2 items-center">
            Empresa: <span className="font-bold text-slate-800">{companyName}</span>
          </div>
          <div className="w-px h-6 bg-slate-300"></div>
          <div className="flex gap-2 items-center">
            Estado: <span className="font-bold text-slate-800">En análisis</span>
          </div>
          <div className="bg-[#3872C4] text-white px-3 py-1 rounded text-xs ml-2 font-bold shadow-sm">
            Madurez: {globalScore > 0 ? globalScore.toFixed(1) : '0.0'} / 5
          </div>
          <div className="flex items-center gap-2 ml-4">
             <button className="p-1.5 bg-white border border-slate-300 rounded text-slate-600 hover:bg-slate-50">
               <Briefcase className="w-4 h-4" />
             </button>
             <button className="p-1.5 bg-white border border-slate-300 rounded text-slate-600 hover:bg-slate-50">
               <FileText className="w-4 h-4" />
             </button>
          </div>
        </div>
      </div>
    </header>
  );
}
