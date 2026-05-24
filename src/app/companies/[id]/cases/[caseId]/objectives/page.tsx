import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { createStrategicObjective, deleteStrategicObjective } from '@/app/actions/cases';
import { 
  Target, Plus, Trash2, CheckCircle2, Calendar,
  TrendingUp, Shield, Database, Building2, 
  GitMerge, BookOpen, Gauge, Star
} from 'lucide-react';

const OBJECTIVE_TYPES = [
  { value: 'MATURITY_LEVEL', label: 'Subir nivel de madurez', icon: TrendingUp, color: 'blue' },
  { value: 'CERTIFICATION', label: 'Prepararse para certificación', icon: Shield, color: 'red' },
  { value: 'DATA_QUALITY', label: 'Mejorar calidad del dato', icon: Star, color: 'yellow' },
  { value: 'GOVERNANCE', label: 'Fortalecer gobierno de datos', icon: Building2, color: 'purple' },
  { value: 'SECURITY', label: 'Reducir riesgos de seguridad', icon: Shield, color: 'orange' },
  { value: 'INTEGRATION', label: 'Integrar sistemas / reducir silos', icon: GitMerge, color: 'teal' },
  { value: 'REGULATORY', label: 'Cumplir requisitos regulatorios', icon: BookOpen, color: 'indigo' },
  { value: 'DATA_CULTURE', label: 'Crear cultura data-driven', icon: Database, color: 'green' },
  { value: 'CUSTOM', label: 'Objetivo personalizado', icon: Gauge, color: 'slate' },
];

const TYPE_COLORS: Record<string, string> = {
  MATURITY_LEVEL: 'bg-blue-100 text-blue-700 border-blue-200',
  CERTIFICATION: 'bg-red-100 text-red-700 border-red-200',
  DATA_QUALITY: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  GOVERNANCE: 'bg-purple-100 text-purple-700 border-purple-200',
  SECURITY: 'bg-orange-100 text-orange-700 border-orange-200',
  INTEGRATION: 'bg-teal-100 text-teal-700 border-teal-200',
  REGULATORY: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  DATA_CULTURE: 'bg-green-100 text-green-700 border-green-200',
  CUSTOM: 'bg-slate-100 text-slate-700 border-slate-200',
};

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: 'bg-red-500 text-white',
  HIGH: 'bg-orange-500 text-white',
  MEDIUM: 'bg-yellow-500 text-white',
  LOW: 'bg-green-500 text-white',
};

export default async function ObjectivesPage({ params }: { params: { id: string; caseId: string } }) {
  const caseData = await prisma.case.findUnique({
    where: { id: params.caseId },
    include: {
      strategicObjectives: {
        include: { dimension: true },
        orderBy: { createdAt: 'asc' }
      },
      company: true,
    }
  });

  if (!caseData) return notFound();

  const dimensions = await prisma.dimension.findMany({ orderBy: { name: 'asc' } });

  async function handleCreate(formData: FormData) {
    'use server';
    formData.append('caseId', params.caseId);
    formData.append('companyId', params.id);
    await createStrategicObjective(formData);
  }

  return (
    <div className="space-y-6">
      
      {/* Intro Banner */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <Target className="w-6 h-6 text-indigo-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-bold text-slate-800">Objetivos Estratégicos</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Define qué quiere lograr esta empresa. El sistema usará estos objetivos junto con las brechas detectadas 
              para <strong>recomendar automáticamente los marcos de referencia más adecuados</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Objetivos existentes */}
      {caseData.strategicObjectives.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-700 text-sm uppercase tracking-wide">Objetivos definidos</h3>
          {caseData.strategicObjectives.map(obj => {
            const typeInfo = OBJECTIVE_TYPES.find(t => t.value === obj.type);
            const Icon = typeInfo?.icon || Target;
            return (
              <div key={obj.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className={`p-2 rounded-lg ${TYPE_COLORS[obj.type] || 'bg-slate-100'} border`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-slate-800 text-sm">{obj.name}</h4>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${PRIORITY_COLORS[obj.priority] || 'bg-slate-400 text-white'}`}>
                          {obj.priority}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${TYPE_COLORS[obj.type]}`}>
                          {typeInfo?.label || obj.type}
                        </span>
                      </div>
                      {obj.description && (
                        <p className="text-xs text-slate-500 mt-1">{obj.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                        {obj.dimension && (
                          <span>📊 Dimensión: <strong>{obj.dimension.name}</strong></span>
                        )}
                        <span>🎯 Nivel objetivo: <strong className="text-blue-600">{obj.targetLevel.toFixed(1)} / 5.0</strong></span>
                        {obj.targetDate && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(obj.targetDate).toLocaleDateString('es-AR')}
                          </span>
                        )}
                      </div>
                      {obj.justification && (
                        <p className="text-xs text-slate-400 mt-1 italic">"{obj.justification}"</p>
                      )}
                    </div>
                  </div>
                  <form action={async () => {
                    'use server';
                    await deleteStrategicObjective(obj.id, params.caseId, params.id);
                  }}>
                    <button type="submit" className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Formulario de nuevo objetivo */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-100 px-5 py-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            Añadir Objetivo Estratégico
          </h3>
        </div>
        
        <form action={handleCreate} className="p-5 space-y-5">
          
          {/* Tipo de objetivo */}
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-2">
              Tipo de objetivo <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {OBJECTIVE_TYPES.map(t => {
                const Icon = t.icon;
                return (
                  <label
                    key={t.value}
                    className="flex items-center gap-2 cursor-pointer border rounded-lg p-2.5 transition-all hover:border-blue-300 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50"
                  >
                    <input type="radio" name="type" value={t.value} required className="accent-blue-600" />
                    <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-xs font-medium text-slate-700 leading-tight">{t.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Nombre */}
            <div className="col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                Nombre del objetivo <span className="text-red-500">*</span>
              </label>
              <input
                name="name"
                required
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Ej: Certificar ISO 27001 en Seguridad para fin de año"
              />
            </div>

            {/* Descripción */}
            <div className="col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">Descripción</label>
              <textarea
                name="description"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm resize-none h-16 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Contexto adicional sobre este objetivo"
              />
            </div>

            {/* Dimensión */}
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Dimensión afectada</label>
              <select
                name="dimensionId"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">— Todas las dimensiones —</option>
                {dimensions.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            {/* Nivel objetivo */}
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                Nivel objetivo (escala 0–5)
              </label>
              <select
                name="targetLevel"
                defaultValue="4"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="2">2.0 — Parcialmente definido</option>
                <option value="3">3.0 — Definido y formalizado</option>
                <option value="4">4.0 — Gestionado con métricas</option>
                <option value="5">5.0 — Optimizado / Certificado</option>
              </select>
            </div>

            {/* Prioridad */}
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Prioridad</label>
              <select
                name="priority"
                defaultValue="HIGH"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="CRITICAL">🔴 Crítica</option>
                <option value="HIGH">🟠 Alta</option>
                <option value="MEDIUM">🟡 Media</option>
                <option value="LOW">🟢 Baja</option>
              </select>
            </div>

            {/* Fecha objetivo */}
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Fecha objetivo</label>
              <input
                type="date"
                name="targetDate"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Justificación */}
            <div className="col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">Justificación</label>
              <input
                name="justification"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="¿Por qué este objetivo es importante para la organización?"
              />
            </div>

            {/* Restricciones */}
            <div className="col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">Restricciones o condiciones</label>
              <input
                name="constraints"
                className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Ej: presupuesto limitado, equipo de 2 personas, plazo de 6 meses"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-sm text-sm"
            >
              <Plus className="w-4 h-4" />
              Añadir Objetivo
            </button>
          </div>
        </form>
      </div>

      {/* CTA si hay objetivos */}
      {caseData.strategicObjectives.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <p className="text-sm text-green-800">
            <strong>{caseData.strategicObjectives.length} objetivo(s)</strong> definidos. 
            Completá la evaluación para que el sistema calcule brechas y recomiende marcos automáticamente.
          </p>
        </div>
      )}
    </div>
  );
}
