'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createFramework, updateFramework, CriterionInput, DomainInput } from '@/app/actions/frameworks';
import { ArrowLeft, Save, FileText, CheckSquare, Users, BarChart, ShieldCheck, Plus, Trash2, FolderPlus, ChevronRight } from 'lucide-react';
import Link from 'next/link';

type TabType = 'POLICY' | 'PROCESS' | 'ROLE' | 'METRIC' | 'CONTROL';

const CRITERIA_TYPES = [
  { id: 'POLICY', label: 'Políticas', icon: FileText, colorClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  { id: 'PROCESS', label: 'Procesos', icon: CheckSquare, colorClass: 'bg-green-100 text-green-800 border-green-200' },
  { id: 'ROLE', label: 'Roles', icon: Users, colorClass: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'METRIC', label: 'Métricas', icon: BarChart, colorClass: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  { id: 'CONTROL', label: 'Controles', icon: ShieldCheck, colorClass: 'bg-red-100 text-red-800 border-red-200' },
];

export default function FrameworkForm({ initialData }: { initialData?: any }) {
  const router = useRouter();
  const isEdit = !!initialData;
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    version: initialData?.version || '',
    description: initialData?.description || '',
  });

  const [domains, setDomains] = useState<(DomainInput & { id: string })[]>(
    initialData?.domains?.map((d: any) => ({
      id: d.id || Math.random().toString(36).substr(2, 9),
      name: d.name,
      description: d.description || '',
      criteria: d.criteria.map((c: any) => ({
        type: c.type,
        name: c.name,
        description: c.description || ''
      }))
    })) || []
  );

  const [activeDomainId, setActiveDomainId] = useState<string | null>(domains.length > 0 ? domains[0].id : null);
  const [activeTab, setActiveTab] = useState<TabType>('POLICY');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const addDomain = () => {
    const newId = Math.random().toString(36).substr(2, 9);
    setDomains(prev => [...prev, { id: newId, name: '', description: '', criteria: [] }]);
    setActiveDomainId(newId);
  };

  const updateDomain = (id: string, field: 'name' | 'description', value: string) => {
    setDomains(prev => prev.map(d => d.id === id ? { ...d, [field]: value } : d));
  };

  const removeDomain = (id: string) => {
    setDomains(prev => prev.filter(d => d.id !== id));
    if (activeDomainId === id) setActiveDomainId(null);
  };

  const addCriterion = (domainId: string, type: TabType) => {
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        return { ...d, criteria: [...d.criteria, { type, name: '', description: '' }] };
      }
      return d;
    }));
  };

  const updateCriterion = (domainId: string, criterionIndex: number, field: 'name' | 'description', value: string) => {
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        const newCriteria = [...d.criteria];
        newCriteria[criterionIndex] = { ...newCriteria[criterionIndex], [field]: value };
        return { ...d, criteria: newCriteria };
      }
      return d;
    }));
  };

  const removeCriterion = (domainId: string, criterionIndex: number) => {
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        return { ...d, criteria: d.criteria.filter((_, i) => i !== criterionIndex) };
      }
      return d;
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const cleanedDomains = domains
        .filter(d => d.name.trim() !== '')
        .map(d => ({
          name: d.name,
          description: d.description,
          criteria: d.criteria.filter(c => c.name.trim() !== '')
        }));

      if (isEdit) {
        await updateFramework(initialData.id, {
          ...formData,
          domains: cleanedDomains
        });
      } else {
        await createFramework({
          ...formData,
          domains: cleanedDomains
        });
      }
    } catch (error) {
      console.error(error);
      setIsSubmitting(false);
    }
  };

  const activeDomain = domains.find(d => d.id === activeDomainId);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/frameworks" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors mb-2">
            <ArrowLeft className="w-4 h-4" />
            Volver a Marcos
          </Link>
          <h1 className="text-2xl font-bold text-slate-800">
            {isEdit ? 'Editar Marco Multidimensional' : 'Agregar Marco Multidimensional'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isEdit ? 'Modifica los datos, áreas y requisitos del marco existente.' : 'Modela un marco complejo dividiéndolo en dominios (áreas) y sus criterios.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Header Data */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Información General</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Nombre del Marco *</label>
              <input required name="name" value={formData.name} onChange={handleInputChange} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-600" placeholder="Ej: DAMA-DMBOK" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Versión</label>
              <input name="version" value={formData.version} onChange={handleInputChange} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-600" placeholder="Ej: 2.0" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">Descripción Breve</label>
              <textarea name="description" value={formData.description} onChange={handleInputChange} rows={2} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-600" placeholder="Describe el objetivo y alcance del marco..."></textarea>
            </div>
          </div>
        </div>

        {/* DOMAINS SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Sidebar: Domains List */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h2 className="font-bold text-slate-800">Dominios / Áreas</h2>
                <button type="button" onClick={addDomain} className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition-colors">
                  <FolderPlus className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[600px]">
                {domains.length === 0 ? (
                  <div className="text-center py-8 px-4 border-2 border-dashed border-slate-200 rounded-lg">
                    <p className="text-sm text-slate-500 mb-3">No has agregado ningún dominio aún.</p>
                    <button type="button" onClick={addDomain} className="text-xs bg-blue-50 text-blue-700 font-semibold px-3 py-1.5 rounded-md hover:bg-blue-100">
                      Crear primer Dominio
                    </button>
                  </div>
                ) : (
                  domains.map((domain) => {
                    const isActive = activeDomainId === domain.id;
                    const totalCriteria = domain.criteria.length;
                    return (
                      <div 
                        key={domain.id}
                        onClick={() => setActiveDomainId(domain.id)}
                        className={`cursor-pointer rounded-lg border p-3 transition-all ${isActive ? 'border-blue-600 bg-blue-50 shadow-sm ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0 pr-2">
                            <input 
                              value={domain.name}
                              onChange={(e) => updateDomain(domain.id, 'name', e.target.value)}
                              placeholder="Nombre (Ej: Seguridad)"
                              className={`w-full text-sm font-bold bg-transparent border-none p-0 focus:ring-0 placeholder:text-slate-400 ${isActive ? 'text-blue-900' : 'text-slate-700'}`}
                              onClick={(e) => e.stopPropagation()}
                            />
                            <p className="text-xs text-slate-500 mt-1">{totalCriteria} criterios vinculados</p>
                          </div>
                          {isActive && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); removeDomain(domain.id); }} className="text-slate-400 hover:text-red-500 p-1">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Content: Criteria Builder for Active Domain */}
          <div className="lg:col-span-8">
            {!activeDomain ? (
              <div className="bg-slate-50 border border-slate-200 border-dashed rounded-xl h-full flex flex-col items-center justify-center p-12 text-center min-h-[400px]">
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
                  <FolderPlus className="w-8 h-8 text-blue-300" />
                </div>
                <h3 className="text-lg font-bold text-slate-700">Selecciona o crea un Dominio</h3>
                <p className="text-slate-500 text-sm mt-2 max-w-sm">Los criterios (Políticas, Procesos, Roles, etc.) pertenecen a un dominio específico. Selecciona uno en el panel izquierdo para comenzar.</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full animate-in fade-in zoom-in-95 duration-200">
                
                {/* Domain Header */}
                <div className="p-6 bg-slate-50 border-b border-slate-200 space-y-3">
                  <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
                    <span>{formData.name || 'Nuevo Marco'}</span>
                    <ChevronRight className="w-4 h-4" />
                    <span className="text-slate-800">{activeDomain.name || 'Dominio Sin Nombre'}</span>
                  </div>
                  <input 
                    value={activeDomain.description}
                    onChange={(e) => updateDomain(activeDomain.id, 'description', e.target.value)}
                    placeholder="Descripción opcional del dominio (Ej: Controles físicos y lógicos de acceso)"
                    className="w-full text-sm bg-white border border-slate-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-200 overflow-x-auto">
                  {CRITERIA_TYPES.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    const count = activeDomain.criteria.filter(c => c.type === tab.id).length;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as TabType)}
                        className={`flex items-center gap-2 px-5 py-3 font-semibold text-sm transition-colors border-b-2 whitespace-nowrap ${isActive ? 'border-blue-600 text-blue-700 bg-white' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
                      >
                        <Icon className="w-4 h-4" />
                        {tab.label}
                        {count > 0 && (
                          <span className={`ml-1 px-2 py-0.5 rounded-full text-xs ${tab.colorClass}`}>
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Content */}
                <div className="p-6 flex-1 bg-slate-50/50">
                  {CRITERIA_TYPES.map(tab => {
                    if (activeTab !== tab.id) return null;
                    const currentCriteria = activeDomain.criteria.map((c, i) => ({ ...c, originalIndex: i })).filter(c => c.type === tab.id);

                    return (
                      <div key={tab.id} className="space-y-4 animate-in fade-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                          <div>
                            <h3 className="font-bold text-slate-800">Gestionar {tab.label}</h3>
                            <p className="text-xs text-slate-500">Para el dominio: <strong>{activeDomain.name || 'Sin Nombre'}</strong></p>
                          </div>
                          <button type="button" onClick={() => addCriterion(activeDomain.id, tab.id as TabType)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold border shadow-sm ${tab.colorClass} hover:opacity-80 transition-opacity`}>
                            <Plus className="w-4 h-4" />
                            Añadir {tab.label.slice(0, -1)}
                          </button>
                        </div>

                        {currentCriteria.length === 0 ? (
                          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl bg-white">
                            <tab.icon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                            <p className="text-slate-500 text-sm">No hay {tab.label.toLowerCase()} cargadas en este dominio.</p>
                            <button type="button" onClick={() => addCriterion(activeDomain.id, tab.id as TabType)} className="text-blue-600 text-sm font-semibold hover:underline mt-2">Agregar la primera</button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {currentCriteria.map((c) => (
                              <div key={c.originalIndex} className="flex items-start gap-4 p-4 border border-slate-200 rounded-xl bg-white shadow-sm group">
                                <div className="flex-1 space-y-3">
                                  <input
                                    value={c.name}
                                    onChange={(e) => updateCriterion(activeDomain.id, c.originalIndex, 'name', e.target.value)}
                                    placeholder={`Nombre de la ${tab.label.slice(0, -1)} (Ej: Política de Retención)`}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-600"
                                    required
                                  />
                                  <textarea
                                    value={c.description}
                                    onChange={(e) => updateCriterion(activeDomain.id, c.originalIndex, 'description', e.target.value)}
                                    placeholder={`Descripción detallada...`}
                                    rows={2}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 bg-slate-50 focus:bg-white transition-colors"
                                  />
                                </div>
                                <button type="button" onClick={() => removeCriterion(activeDomain.id, c.originalIndex)} className="text-slate-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors mt-1" title="Eliminar criterio">
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-slate-200">
          <button
            type="submit"
            disabled={isSubmitting || domains.length === 0}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span className="animate-pulse">Guardando...</span>
            ) : (
              <>
                <Save className="w-5 h-5" />
                {isEdit ? 'Guardar Cambios' : 'Crear Marco Multidimensional'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
