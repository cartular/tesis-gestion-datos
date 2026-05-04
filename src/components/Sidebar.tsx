'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Database, Home, Building2, FolderKanban, Layers, ArrowLeftRight, Lightbulb, Map, ChevronRight } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();
  const isActive = (path: string) => path === '/' ? pathname === '/' : pathname.startsWith(path);

  const NavItem = ({ href, icon: Icon, label }: { href: string; icon: any; label: string }) => {
    const active = isActive(href);
    return (
      <Link href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group ${
        active
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/30'
          : 'text-slate-400 hover:text-white hover:bg-white/10'
      }`}>
        <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`} />
        <span className="text-sm font-medium">{label}</span>
        {active && <ChevronRight className="w-4 h-4 ml-auto text-blue-200" />}
      </Link>
    );
  };

  return (
    <aside className="w-[260px] h-screen bg-[#0F172A] border-r border-white/5 flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/50">
            <Database className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-tight">DataGov</h1>
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest">Consulting Platform</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
        <div>
          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest px-3 mb-2">Principal</p>
          <div className="space-y-0.5">
            <NavItem href="/" icon={Home} label="Dashboard" />
            <NavItem href="/companies" icon={Building2} label="Empresas" />
            <NavItem href="/cases" icon={FolderKanban} label="Casos" />
          </div>
        </div>

        <div>
          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest px-3 mb-2">Análisis</p>
          <div className="space-y-0.5">
            <NavItem href="/frameworks" icon={Layers} label="Marcos" />
            <NavItem href="/frameworks/compare" icon={ArrowLeftRight} label="Comparar Marcos" />
            <NavItem href="/recommendations" icon={Lightbulb} label="Recomendaciones" />
            <NavItem href="/roadmap" icon={Map} label="Roadmap" />
          </div>
        </div>
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <div className="bg-white/5 rounded-lg px-3 py-2.5">
          <p className="text-[10px] text-slate-500 font-medium">Tesis Universitaria</p>
          <p className="text-xs text-slate-400 mt-0.5">Gestión de Datos como</p>
          <p className="text-xs text-slate-400">Activo Estratégico</p>
        </div>
      </div>
    </aside>
  );
}
