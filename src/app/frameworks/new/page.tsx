'use client';

import { useState } from 'react';
import { Layers, Wand2, Loader2, Save, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { createFramework, autocompleteFrameworkData } from '@/app/actions/frameworks';

export default function NewFrameworkPage() {
  const [formData, setFormData] = useState({
    name: '',
    version: '',
    category: '',
    description: '',
    complexity: '',
    applicability: '',
    strategicFocus: '',
    strengths: '',
    weaknesses: '',
    useCases: '',
    prerequisites: '',
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAutocomplete = async () => {
    if (!formData.name) {
      alert("Por favor, ingresa el nombre del marco primero para autocompletar.");
      return;
    }
    
    setIsGenerating(true);
    try {
      const generatedData = await autocompleteFrameworkData(formData.name);
      setFormData(prev => ({
        ...prev,
        ...generatedData,
      }));
    } catch (error) {
      console.error("Error al generar datos", error);
      alert("Hubo un error al autocompletar los datos.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    
    const data = new FormData();
    Object.entries(formData).forEach(([key, value]) => {
      data.append(key, value);
    });

    try {
      await createFramework(data);
    } catch (error) {
      console.error("Error saving framework", error);
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/frameworks" className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" />
            Cargar Nuevo Marco
          </h1>
          <p className="text-sm text-slate-500">Agrega un nuevo marco de referencia a la biblioteca.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* AI Assistant Banner */}
        <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border-b border-indigo-100 p-5 flex items-start justify-between">
          <div className="flex gap-3">
            <div className="bg-indigo-100 p-2 rounded-lg text-indigo-600 h-fit">
              <Wand2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-indigo-900">Asistente IA disponible</h3>
              <p className="text-sm text-indigo-700 mt-1 max-w-xl">
                Ingresa el nombre del marco y presiona "Autocompletar con IA" para que nuestra IA analice y llene el resto de los campos automáticamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAutocomplete}
            disabled={isGenerating || !formData.name}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all shadow-sm
              ${(!formData.name || isGenerating) 
                ? 'bg-indigo-100 text-indigo-400 cursor-not-allowed' 
                : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md'
              }`}
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            {isGenerating ? 'Generando...' : 'Autocompletar con IA'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700">Nombre del Marco *</label>
              <input 
                required
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Ej. DAMA-DMBOK, COBIT 2019, ISO 27001..."
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-slate-900"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Versión</label>
              <input 
                name="version"
                value={formData.version}
                onChange={handleChange}
                placeholder="Ej. 2.0, 2019..."
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Categoría</label>
              <select 
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                <option value="">Seleccionar categoría...</option>
                <option value="GOVERNANCE">Gobernanza</option>
                <option value="QUALITY">Calidad</option>
                <option value="SECURITY">Seguridad</option>
                <option value="ARCHITECTURE">Arquitectura</option>
                <option value="PROCESS">Procesos</option>
              </select>
            </div>
            
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700">Descripción</label>
              <textarea 
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                placeholder="Breve descripción del marco..."
              />
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Complejidad</label>
              <select 
                name="complexity"
                value={formData.complexity}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                <option value="">Seleccionar complejidad...</option>
                <option value="LOW">Baja</option>
                <option value="MEDIUM">Media</option>
                <option value="HIGH">Alta</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Enfoque Estratégico</label>
              <input 
                name="strategicFocus"
                value={formData.strategicFocus}
                onChange={handleChange}
                placeholder="Ej. Alineación de TI, Calidad de datos..."
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700">Aplicabilidad</label>
              <textarea 
                name="applicability"
                value={formData.applicability}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Fortalezas</label>
              <textarea 
                name="strengths"
                value={formData.strengths}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none text-green-700 bg-green-50/30"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Debilidades / Desafíos</label>
              <textarea 
                name="weaknesses"
                value={formData.weaknesses}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none text-red-700 bg-red-50/30"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700">Casos de Uso Principales</label>
              <input 
                name="useCases"
                value={formData.useCases}
                onChange={handleChange}
                placeholder="Ej. Empresas muy reguladas, Bancos..."
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold text-slate-700">Prerrequisitos</label>
              <input 
                name="prerequisites"
                value={formData.prerequisites}
                onChange={handleChange}
                placeholder="Ej. Equipo dedicado, presupuesto asignado..."
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex justify-end gap-3">
            <Link 
              href="/frameworks"
              className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={isSaving || !formData.name}
              className={`flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-all shadow-sm
                ${(isSaving || !formData.name) 
                  ? 'bg-blue-300 text-white cursor-not-allowed' 
                  : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md'
                }`}
            >
              {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
              {isSaving ? 'Guardando...' : 'Guardar Marco'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
