'use client';

import { useState } from 'react';

type CriteriaSummary = {
  type: string;
  count: number;
};

interface DomainTooltipProps {
  domainName: string;
  totalCriteria: number;
  criteriaSummary: CriteriaSummary[];
}

export default function DomainTooltip({ domainName, totalCriteria, criteriaSummary }: DomainTooltipProps) {
  const [isHovered, setIsHovered] = useState(false);

  const getLabel = (type: string) => {
    const map: Record<string, string> = {
      'POLICY': 'Políticas',
      'PROCESS': 'Procesos',
      'ROLE': 'Roles',
      'METRIC': 'Métricas',
      'CONTROL': 'Controles',
    };
    return map[type] || type;
  };

  return (
    <div 
      className="relative flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 transition-colors group cursor-help"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span className="text-slate-700 font-semibold line-clamp-1 group-hover:text-blue-800 transition-colors">
        {domainName}
      </span>
      <span className="text-slate-500 font-medium px-2 py-0.5 bg-white border border-slate-200 rounded-full shadow-sm group-hover:border-blue-200 group-hover:text-blue-700 transition-colors">
        {totalCriteria} reqs
      </span>

      {isHovered && criteriaSummary.length > 0 && (
        <div className="absolute z-50 left-1/2 -translate-x-1/2 bottom-full mb-2 w-48 bg-slate-800 text-white rounded-lg shadow-xl p-3 animate-in fade-in zoom-in-95 duration-150">
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-slate-800 rotate-45"></div>
          <p className="font-semibold text-sm mb-2 border-b border-slate-600 pb-1 text-slate-200">
            Desglose de criterios:
          </p>
          <ul className="space-y-1.5">
            {criteriaSummary.map((c) => (
              <li key={c.type} className="flex justify-between text-xs items-center">
                <span className="text-slate-300">{getLabel(c.type)}</span>
                <span className="font-bold bg-slate-700 px-1.5 py-0.5 rounded text-slate-100">{c.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
