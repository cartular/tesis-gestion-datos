import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET() {
  try {
    // Check if data already exists to avoid duplicate seed
    const count = await prisma.framework.count();
    if (count > 0) {
      return NextResponse.json({ message: 'Database already seeded' });
    }

    // Create Base Framework
    const framework = await prisma.framework.create({
      data: {
        name: 'DAMA-DMBOK v2',
        description: 'Data Management Book of Knowledge',
        version: '2.0',
        dimensions: {
          create: [
            { name: 'Gobierno de Datos', description: 'Ejercicio de autoridad y control...', weight: 1.0 },
            { name: 'Arquitectura de Datos', description: 'Definir el modelo corporativo...', weight: 1.0 },
            { name: 'Calidad de Datos', description: 'Asegurar aptitud para el uso...', weight: 1.5 },
            { name: 'Metadatos', description: 'Datos sobre los datos...', weight: 1.0 },
          ]
        }
      },
      include: { dimensions: true }
    });

    // Extract dimensions manually
    const dims = framework.dimensions;

    // Create Questions for Governance
    await prisma.question.createMany({
      data: [
        { text: '¿Existe un comité de gobierno de datos formalizado e involucrado?', dimensionId: dims.find(d => d.name === 'Gobierno de Datos')!.id, order: 1 },
        { text: '¿Están definidos y asignados los roles de Data Owner y Data Steward?', dimensionId: dims.find(d => d.name === 'Gobierno de Datos')!.id, order: 2 },
        { text: '¿Se encuentra documentada la arquitectura empresarial de datos?', dimensionId: dims.find(d => d.name === 'Arquitectura de Datos')!.id, order: 1 },
        { text: '¿Qué tan automatizado está el perfilado y medición de calidad de los datos críticos?', dimensionId: dims.find(d => d.name === 'Calidad de Datos')!.id, order: 1 },
        { text: '¿Existe un catálogo de metadatos centralizado accesible para negocio y TI?', dimensionId: dims.find(d => d.name === 'Metadatos')!.id, order: 1 },
      ]
    });

    // Create a Dummy Company
    const company = await prisma.company.create({
      data: {
        name: 'TechSolutions SRL',
        industry: 'IT Services',
        contactName: 'Juan Pérez',
        email: 'juan.perez@techsolutions.com',
      }
    });

    // Create a Case (Assessment)
    await prisma.case.create({
      data: {
        title: 'Evaluación Baseline Q3',
        description: 'Evaluación inicial de madurez de datos.',
        status: 'IN_PROGRESS',
        companyId: company.id,
        frameworkId: framework.id
      }
    });

    return NextResponse.json({ message: 'Database successfully seeded!' });
  } catch (error) {
    console.error('Seed Error:', error);
    return NextResponse.json({ error: 'Failed to seed database' }, { status: 500 });
  }
}
