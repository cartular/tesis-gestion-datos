'use server';

import prisma from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function createFramework(formData: FormData) {
  const name = formData.get('name') as string;
  const version = formData.get('version') as string;
  const category = formData.get('category') as string;
  const description = formData.get('description') as string;
  const complexity = formData.get('complexity') as string;
  const applicability = formData.get('applicability') as string;
  const strategicFocus = formData.get('strategicFocus') as string;
  const strengths = formData.get('strengths') as string;
  const weaknesses = formData.get('weaknesses') as string;
  const useCases = formData.get('useCases') as string;
  const prerequisites = formData.get('prerequisites') as string;

  if (!name) return;

  await prisma.framework.create({
    data: {
      name,
      version,
      category,
      description,
      complexity,
      applicability,
      strategicFocus,
      strengths,
      weaknesses,
      useCases,
      prerequisites,
      isActive: true,
      weight: 1.0,
    },
  });

  revalidatePath('/frameworks');
  redirect('/frameworks');
}

export async function autocompleteFrameworkData(name: string) {
  // Mock AI completion
  await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate AI processing delay

  const lowerName = name.toLowerCase();

  // Return a mock AI generated response based on keywords, or a generic response
  if (lowerName.includes('dama') || lowerName.includes('dmbok')) {
    return {
      version: '2.0',
      category: 'GOVERNANCE',
      description: 'DAMA-DMBOK proporciona el marco definitivo sobre mejores prácticas en gestión y gobierno de datos a nivel global.',
      complexity: 'HIGH',
      applicability: 'Empresas maduras con necesidades complejas de gestión de datos.',
      strategicFocus: 'Establecer un gobierno de datos robusto y mejorar la calidad y arquitectura de los datos.',
      strengths: 'Extremadamente detallado y abarca todas las áreas de la gestión de datos.',
      weaknesses: 'Puede ser abrumador para pymes debido a su complejidad.',
      useCases: 'Implementación de gobierno corporativo, mejora de calidad de datos.',
      prerequisites: 'Compromiso directivo y un equipo dedicado de gobierno de datos.'
    };
  } else if (lowerName.includes('cobit')) {
    return {
      version: '2019',
      category: 'GOVERNANCE',
      description: 'COBIT es un marco global para el gobierno y la gestión de la información y la tecnología de la empresa (EGIT).',
      complexity: 'HIGH',
      applicability: 'Grandes organizaciones con fuerte dependencia de la tecnología.',
      strategicFocus: 'Alineación de TI con los objetivos de negocio y mitigación de riesgos.',
      strengths: 'Fuerte enfoque en la alineación estratégica y gestión de riesgos.',
      weaknesses: 'Requiere tiempo significativo para la adaptación e implementación.',
      useCases: 'Auditoría de TI, cumplimiento normativo.',
      prerequisites: 'Conocimiento profundo de los procesos de negocio y de TI.'
    };
  } else if (lowerName.includes('iso 27001') || lowerName.includes('seguridad')) {
    return {
      version: '2022',
      category: 'SECURITY',
      description: 'Estándar internacional para la gestión de la seguridad de la información (SGSI).',
      complexity: 'MEDIUM',
      applicability: 'Cualquier organización que maneje datos sensibles o requiera cumplimiento normativo estricto.',
      strategicFocus: 'Protección de la confidencialidad, integridad y disponibilidad de la información.',
      strengths: 'Reconocimiento internacional, proporciona un enfoque estructurado.',
      weaknesses: 'El proceso de certificación puede ser costoso y requiere mantenimiento continuo.',
      useCases: 'Cumplimiento normativo, protección contra ciberataques.',
      prerequisites: 'Presupuesto para seguridad y compromiso de la alta dirección.'
    };
  } else {
    // Generico
    return {
      version: '1.0',
      category: 'PROCESS',
      description: 'Un marco de trabajo generado por IA enfocado en la mejora continua de procesos y flujos de datos.',
      complexity: 'MEDIUM',
      applicability: 'Empresas en proceso de transformación digital.',
      strategicFocus: 'Optimización de recursos y mejora de la eficiencia operativa.',
      strengths: 'Fácil adaptación a diferentes entornos.',
      weaknesses: 'Falta de especificidad para industrias altamente reguladas.',
      useCases: 'Estandarización de procesos internos, migración a la nube.',
      prerequisites: 'Disposición al cambio organizacional.'
    };
  }
}
