'use client';

import { useState } from 'react';
import { createCase } from '@/app/actions/cases';
import { 
  ArrowLeft, ArrowRight, FolderKanban, Save, 
  Building2, Shield, Target, CheckCircle2, Info
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const SECTORS = [
  'Agro / Agtech', 'Banca y Finanzas', 'Salud / Pharma', 'Retail / Comercio',
  'Logística / Transporte', 'Tecnología / Software', 'Gobierno / Sector Público',
  'Educación', 'Energía / Utilities', 'Manufactura', 'Telecomunicaciones', 'Otro'
];

const ORG_SIZES = [
  { value: 'MICRO', label: 'Micro (<10 empleados)' },
  { value: 'SMALL', label: 'Pequeña (10–50)' },
  { value: 'MEDIUM', label: 'Mediana (50–250)' },
  { value: 'LARGE', label: 'Grande (250–1000)' },
  { value: 'ENTERPRISE', label: 'Corporación (>1000)' },
];

const CRITICALITY = [
  { value: 'LOW', label: 'Baja — datos operativos no sensibles', color: 'bg-green-100 text-green-700' },
  { value: 'MEDIUM', label: 'Media — datos de clientes o procesos', color: 'bg-yellow-100 text-yellow-700' },
  { value: 'HIGH', label: 'Alta — datos financieros o estratégicos', color: 'bg-orange-100 text-orange-700' },
  { value: 'CRITICAL', label: 'Crítica — datos sensibles / regulados', color: 'bg-red-100 text-red-700' },
];

const REGULATIONS = [
  'ISO 27001', 'GDPR / RGPD', 'Ley 25326 (Argentina)', 'HIPAA', 'SOX',
  'NIST', 'COBIT', 'LGPD (Brasil)', 'PCI-DSS', 'Otra regulación'
];

const STEPS = [
  { id: 1, title: 'Identificación', icon: FolderKanban, description: 'Nombre y alcance del diagnóstico' },
  { id: 2, title: 'Contexto', icon: Building2, description: 'Sector, tamaño y responsable' },
  { id: 3, title: 'Datos y Riesgo', icon: Shield, description: 'Criticidad y regulaciones' },
];

interface Props {
  params: { id: string };
}

export default function NewCasePage({ params }: Props) {
  const companyId = params.id;
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selectedRegs, setSelectedRegs] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    evaluatedArea: '',
    responsibleName: '',
    sector: '',
    orgSize: '',
    dataCriticality: '',
  });

  const toggleReg = (reg: string) => {
    setSelectedRegs(prev => 
      prev.includes(reg) ? prev.filter(r => r !== reg) : [...prev, reg]
    );
  };

  const canNext = () => {
    if (step === 1) return formData.title.trim().length > 2;
    if (step === 2) return formData.sector && formData.orgSize;
    return true;
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const fd = new FormData();
    fd.append('companyId', companyId);
    fd.append('title', formData.title);
    fd.append('description', formData.description);
    fd.append('evaluatedArea', formData.evaluatedArea);
    fd.append('responsibleName', formData.responsibleName);
    fd.append('sector', formData.sector);
    fd.append('orgSize', formData.orgSize);
    fd.append('dataCriticality', formData.dataCriticality);
    selectedRegs.forEach(r => fd.append('dataRegulations', r));

    try {
      const newCase = await createCase(fd);
      router.push(`/companies/${companyId}/cases/${newCase.id}/evaluate`);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto mt-4 space-y-6">
      
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href={`/companies/${companyId}/cases`} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-blue-600" />
            Nueva Evaluación
          </h1>
          <p className="text-sm text-slate-500">El sistema recomendará marcos automáticamente al completar</p>
        </div>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isDone = step > s.id;
          const isActive = step === s.id;
          return (
            <div key={s.id} className="flex items-center flex-1">
              <div className={`flex items-center gap-2 py-2 px-3 rounded-lg border transition-all ${
                isActive ? 'bg-blue-600 border-blue-600 text-white' :
                isDone ? 'bg-green-50 border-green-200 text-green-700' :
                'bg-white border-slate-200 text-slate-400'
              }`}>
                {isDone ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Icon className="w-4 h-4 shrink-0" />}
                <div className="hidden sm:block">
                  <p className="text-xs font-bold">{s.title}</p>
                </div>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-px flex-1 mx-2 ${step > s.id ? 'bg-green-300' : 'bg-slate-200'}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* Form Card */}
      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          
          {/* PASO 1: Identificación */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800 mb-1">Identificación del Diagnóstico</h2>
                <p className="text-sm text-slate-500">Define el alcance y nombre de esta evaluación.</p>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">
                  Nombre del diagnóstico <span className="text-red-500">*</span>
                </label>
                <input
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Ej: Diagnóstico de Madurez de Datos Q1 2026"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Área evaluada</label>
                <input
                  value={formData.evaluatedArea}
                  onChange={e => setFormData({ ...formData, evaluatedArea: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Ej: Área de TI, Toda la organización, Gerencia de Datos"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Descripción / Alcance</label>
                <textarea
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 h-24 resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="¿Cuál es el objetivo y alcance de este diagnóstico?"
                />
              </div>
            </div>
          )}

          {/* PASO 2: Contexto */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800 mb-1">Contexto Organizacional</h2>
                <p className="text-sm text-slate-500">Esta información mejora la precisión de los marcos recomendados.</p>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">
                  Sector de industria <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SECTORS.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFormData({ ...formData, sector: s })}
                      className={`text-left text-sm px-3 py-2 rounded-lg border transition-all ${
                        formData.sector === s
                          ? 'bg-blue-600 border-blue-600 text-white font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-2">
                  Tamaño de la organización <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  {ORG_SIZES.map(os => (
                    <button
                      key={os.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, orgSize: os.value })}
                      className={`w-full text-left text-sm px-4 py-2.5 rounded-lg border transition-all ${
                        formData.orgSize === os.value
                          ? 'bg-blue-600 border-blue-600 text-white font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'
                      }`}
                    >
                      {os.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Responsable del diagnóstico</label>
                <input
                  value={formData.responsibleName}
                  onChange={e => setFormData({ ...formData, responsibleName: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Nombre del consultor o responsable"
                />
              </div>
            </div>
          )}

          {/* PASO 3: Datos y Riesgo */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800 mb-1">Criticidad de Datos y Regulaciones</h2>
                <p className="text-sm text-slate-500 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" />
                  Esta información influye directamente en los marcos de seguridad y cumplimiento recomendados.
                </p>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-2">Criticidad de los datos manejados</label>
                <div className="space-y-2">
                  {CRITICALITY.map(c => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, dataCriticality: c.value })}
                      className={`w-full text-left text-sm px-4 py-2.5 rounded-lg border transition-all ${
                        formData.dataCriticality === c.value
                          ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                          : 'bg-white border-slate-200 hover:border-blue-200'
                      }`}
                    >
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold mr-2 ${c.color}`}>{c.value}</span>
                      <span className="text-slate-600">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-2">
                  Regulaciones aplicables <span className="text-slate-400 font-normal">(seleccioná todas las que apliquen)</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {REGULATIONS.map(reg => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => toggleReg(reg)}
                      className={`text-left text-sm px-3 py-2 rounded-lg border transition-all ${
                        selectedRegs.includes(reg)
                          ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                      }`}
                    >
                      {selectedRegs.includes(reg) ? '✓ ' : ''}{reg}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 rounded-lg text-slate-600 hover:bg-slate-50 font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Anterior
            </button>
          ) : (
            <div />
          )}

          {step < STEPS.length ? (
            <button
              type="button"
              onClick={() => setStep(s => s + 1)}
              disabled={!canNext()}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Siguiente
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors shadow-sm disabled:opacity-70"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Crear y Comenzar Evaluación
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
