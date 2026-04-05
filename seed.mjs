import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create Frameworks
  const frameworks = [
    {
      name: 'DAMA-DMBOK',
      version: '2.0',
      category: 'Data Management',
      description: 'Data Management Body of Knowledge - comprehensive framework for data management',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Empresas medianas a grandes', 'Cualquier industria']),
      strategicFocus: 'Gobernanza integral y gestión de datos',
      strengths: JSON.stringify(['Cobertura completa de disciplinas de datos', 'Flexible y adaptable', 'Ampliamente adoptado']),
      weaknesses: JSON.stringify(['Curva de aprendizaje pronunciada', 'Requiere cambio cultural significativo']),
      useCases: JSON.stringify(['Estructuración de función de datos', 'Mejora de calidad de datos', 'Gobernanza']),
      prerequisites: JSON.stringify(['Patrocinio ejecutivo', 'Recursos dedicados']),
    },
    {
      name: 'COBIT 2019',
      version: '2019',
      category: 'Governance & Management',
      description: 'Framework de gobernanza y gestión de TI empresarial',
      complexity: 'HIGH',
      applicability: JSON.stringify(['Empresas grandes', 'Sector financiero y regulado']),
      strategicFocus: 'Alineación con objetivos de negocio',
      strengths: JSON.stringify(['Enfoque holistico en gobernanza', 'Reconocido por auditoría', 'Alineación estratégica']),
      weaknesses: JSON.stringify(['Muy extenso', 'Requiere consultoría externa', 'Implementación compleja']),
      useCases: JSON.stringify(['Cumplimiento regulatorio', 'Mejora de gobernanza TI']),
      prerequisites: JSON.stringify(['Equipo dedicado', 'Presupuesto significativo']),
    },
    {
      name: 'ITIL 4',
      version: '4.0',
      category: 'Service Management',
      description: 'Information Technology Infrastructure Library para gestión de servicios',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Cualquier empresa con TI', 'Service providers']),
      strategicFocus: 'Entrega de valor a través de servicios',
      strengths: JSON.stringify(['Procesos claros y documentados', 'Orientado a operaciones', 'Mejora continua']),
      weaknesses: JSON.stringify(['Enfoque operacional limitado en estrategia', 'Puede ser prescriptivo']),
      useCases: JSON.stringify(['Mejora de procesos operacionales', 'Gestión de incidentes']),
      prerequisites: JSON.stringify(['Certificación de personal', 'Cambio en procesos']),
    },
    {
      name: 'ISO 27001',
      version: '2022',
      category: 'Information Security',
      description: 'Standard internacional para gestión de seguridad de la información',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Cualquier empresa', 'Crítico para datos sensibles']),
      strategicFocus: 'Protección de activos de información',
      strengths: JSON.stringify(['Reconocimiento internacional', 'Auditable y certificable', 'Enfoque riesgo']),
      weaknesses: JSON.stringify(['Implementación costosa', 'Mantenimiento continuo requerido']),
      useCases: JSON.stringify(['Certificación de seguridad', 'Cumplimiento contractual']),
      prerequisites: JSON.stringify(['Política de seguridad', 'Recursos de seguridad']),
    },
    {
      name: 'ISO 8000',
      version: '2020',
      category: 'Data Quality',
      description: 'Standard para calidad de datos master data',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Empresas con master data', 'Manufacturing, retail']),
      strategicFocus: 'Calidad de datos maestros',
      strengths: JSON.stringify(['Específico en calidad de datos', 'Mensurable', 'Reconocido internacionalmente']),
      weaknesses: JSON.stringify(['Implementación laboriosa', 'Requiere limpieza de datos']),
      useCases: JSON.stringify(['Mejorar calidad de master data', 'Consolidación de datos']),
      prerequisites: JSON.stringify(['Análisis de datos existentes', 'Herramientas de calidad']),
    },
    {
      name: 'ISO/IEC 25012',
      version: '2008',
      category: 'Data Quality',
      description: 'Standard para dimensiones de calidad de datos',
      complexity: 'LOW',
      applicability: JSON.stringify(['Cualquier organización con datos']),
      strategicFocus: 'Definición de dimensiones de calidad',
      strengths: JSON.stringify(['Framework claro de dimensiones', 'Fácil de entender', 'Aplicable a cualquier dato']),
      weaknesses: JSON.stringify(['Menos exhaustivo que ISO 8000', 'Requiere adaptación específica']),
      useCases: JSON.stringify(['Evaluación de calidad de datos', 'Definición de métricas']),
      prerequisites: JSON.stringify(['Datos disponibles para análisis']),
    },
    {
      name: 'TOGAF',
      version: '9.2',
      category: 'Enterprise Architecture',
      description: 'The Open Group Architecture Framework para arquitectura empresarial',
      complexity: 'HIGH',
      applicability: JSON.stringify(['Empresas grandes', 'Transformación digital']),
      strategicFocus: 'Arquitectura de datos y sistemas',
      strengths: JSON.stringify(['Metodología completa', 'ADM estructurado', 'Alineación estratégica']),
      weaknesses: JSON.stringify(['Curva de aprendizaje empinada', 'Requiere expertos']),
      useCases: JSON.stringify(['Diseño de arquitectura de datos', 'Transformación digital']),
      prerequisites: JSON.stringify(['Equipo de arquitectura', 'Visión estratégica clara']),
    },
    {
      name: 'DCAM',
      version: '1.0',
      category: 'Data Governance',
      description: 'Data Capability Maturity Model para gobernanza de datos',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Cualquier industria', 'Enfoque en gobernanza']),
      strategicFocus: 'Madurez en gobernanza de datos',
      strengths: JSON.stringify(['Específico en gobernanza', 'Fácil de evaluar', 'Alineación organizacional']),
      weaknesses: JSON.stringify(['Menos conocido que DAMA', 'Requiere adaptación']),
      useCases: JSON.stringify(['Evaluación de madurez en gobernanza', 'Mejora de procesos de datos']),
      prerequisites: JSON.stringify(['Compromiso organizacional']),
    },
  ];

  const createdFrameworks = [];
  for (const fw of frameworks) {
    const created = await prisma.framework.create({ data: fw });
    createdFrameworks.push(created);
    console.log(`Created framework: ${fw.name}`);
  }

  // Create Dimensions
  const dimensions = [
    { name: 'Gobierno', description: 'Estructura de gobernanza de datos y toma de decisiones' },
    { name: 'Operación', description: 'Procesos operacionales y gestión del ciclo de vida' },
    { name: 'Calidad de Datos', description: 'Calidad, integridad y precisión de datos' },
    { name: 'Seguridad', description: 'Controles de seguridad e información' },
    { name: 'Arquitectura', description: 'Diseño de arquitectura de datos' },
    { name: 'Cumplimiento', description: 'Cumplimiento normativo y legal' },
    { name: 'Procesos', description: 'Procesos del ciclo de vida de datos' },
    { name: 'Estrategia', description: 'Alineación estratégica de datos' },
  ];

  const createdDimensions = [];
  for (const dim of dimensions) {
    const created = await prisma.dimension.create({ data: dim });
    createdDimensions.push(created);
    console.log(`Created dimension: ${dim.name}`);
  }

  // Create FrameworkAffinity records
  const affinityData = {
    'DAMA-DMBOK': { Gobierno: 0.9, Operación: 0.7, 'Calidad de Datos': 0.95, Seguridad: 0.6, Arquitectura: 0.8, Cumplimiento: 0.7, Procesos: 0.85, Estrategia: 0.85 },
    'COBIT 2019': { Gobierno: 0.95, Operación: 0.8, 'Calidad de Datos': 0.6, Seguridad: 0.8, Arquitectura: 0.65, Cumplimiento: 0.9, Procesos: 0.85, Estrategia: 0.9 },
    'ITIL 4': { Gobierno: 0.6, Operación: 0.95, 'Calidad de Datos': 0.5, Seguridad: 0.7, Arquitectura: 0.55, Cumplimiento: 0.7, Procesos: 0.9, Estrategia: 0.6 },
    'ISO 27001': { Gobierno: 0.7, Operación: 0.7, 'Calidad de Datos': 0.5, Seguridad: 0.95, Arquitectura: 0.5, Cumplimiento: 0.9, Procesos: 0.75, Estrategia: 0.6 },
    'ISO 8000': { Gobierno: 0.5, Operación: 0.5, 'Calidad de Datos': 0.95, Seguridad: 0.4, Arquitectura: 0.5, Cumplimiento: 0.75, Procesos: 0.6, Estrategia: 0.5 },
    'ISO/IEC 25012': { Gobierno: 0.5, Operación: 0.45, 'Calidad de Datos': 0.9, Seguridad: 0.6, Arquitectura: 0.6, Cumplimiento: 0.8, Procesos: 0.55, Estrategia: 0.5 },
    'TOGAF': { Gobierno: 0.7, Operación: 0.6, 'Calidad de Datos': 0.5, Seguridad: 0.5, Arquitectura: 0.95, Cumplimiento: 0.5, Procesos: 0.7, Estrategia: 0.9 },
    'DCAM': { Gobierno: 0.85, Operación: 0.7, 'Calidad de Datos': 0.9, Seguridad: 0.6, Arquitectura: 0.75, Cumplimiento: 0.7, Procesos: 0.75, Estrategia: 0.8 },
  };

  for (const framework of createdFrameworks) {
    const fwAffinities = affinityData[framework.name];
    if (fwAffinities) {
      for (const dimension of createdDimensions) {
        const affinity = fwAffinities[dimension.name] || 0.5;
        await prisma.frameworkAffinity.create({
          data: {
            frameworkId: framework.id,
            dimensionId: dimension.id,
            affinity,
          },
        });
      }
    }
  }
  console.log('Created FrameworkAffinity records');

  // Create Questions - 3 per dimension
  const questionsByDimension = {
    'Gobierno': [
      'Existe un comité formal de gobernanza de datos?',
      'Se definen roles y responsabilidades claras en el equipo de datos?',
      'Se toman decisiones basadas en datos de manera estructurada?',
    ],
    'Operación': [
      'Los procesos de datos están documentados y estandarizados?',
      'Se realiza mantenimiento regular de sistemas de datos?',
      'Existe un plan para gestionar incidentes en datos?',
    ],
    'Calidad de Datos': [
      'Se realizan validaciones de calidad en los datos de entrada?',
      'Se define y mide la calidad de datos según estándares?',
      'Existe una política clara de limpieza y remedición de datos?',
    ],
    'Seguridad': [
      'Se implementan controles de acceso basados en roles?',
      'Se auditea regularmente el acceso a datos sensibles?',
      'Existe un plan de respuesta ante brechas de seguridad?',
    ],
    'Arquitectura': [
      'Se documenta la arquitectura de datos de la organización?',
      'Se planifica el crecimiento futuro de sistemas de datos?',
      'Se integran datos de diferentes sistemas de manera consistente?',
    ],
    'Cumplimiento': [
      'Se cumple con regulaciones de protección de datos?',
      'Se documentan políticas de retención de datos?',
      'Se realiza auditoría de cumplimiento normativo?',
    ],
    'Procesos': [
      'Se tienen procesos para gestionar el ciclo de vida de datos?',
      'Se documenta el linaje de datos (data lineage)?',
      'Se automatiza el movimiento y procesamiento de datos?',
    ],
    'Estrategia': [
      'Existe una estrategia clara de datos alineada con objetivos?',
      'Se invierte en mejora de capacidades de datos?',
      'Se comunica la importancia de datos a toda la organización?',
    ],
  };

  const createdQuestions = [];
  for (const dimension of createdDimensions) {
    const dimQuestions = questionsByDimension[dimension.name] || [];
    for (let i = 0; i < dimQuestions.length; i++) {
      const created = await prisma.question.create({
        data: {
          text: dimQuestions[i],
          dimensionId: dimension.id,
          order: i,
          weight: 1.0,
        },
      });
      createdQuestions.push(created);
    }
  }
  console.log(`Created ${createdQuestions.length} questions`);

  // Create Company
  const company = await prisma.company.create({
    data: {
      name: 'TechSolutions SRL',
      industry: 'Software',
      size: 'MEDIUM',
      employees: 150,
      digitalMaturity: 'MEDIUM',
      mainSystems: JSON.stringify(['ERP SAP', 'CRM Salesforce', 'BI Power BI']),
      regulatoryLevel: 'HIGH',
      strategicObjectives: 'Modernizar la gestión de datos, mejorar la toma de decisiones',
      contactName: 'Juan Pérez',
      email: 'jperez@techsolutions.com',
      description: 'Empresa de software especializada en soluciones empresariales',
    },
  });
  console.log(`Created company: ${company.name}`);

  // Create Case
  const theCase = await prisma.case.create({
    data: {
      title: 'Análisis de Madurez Q1 2025',
      description: 'Evaluación de madurez en gobernanza y gestión de datos',
      status: 'COMPLETED',
      companyId: company.id,
      globalScore: 1.8,
    },
  });
  console.log(`Created case: ${theCase.title}`);

  // Create AssessmentResponses - low scores reflecting problems
  const lowScores = [1, 1, 2, 1, 2, 1, 1, 2, 2, 1, 2, 2, 1, 1, 2, 1, 2, 1, 2, 2, 1, 2, 1, 2];
  for (let i = 0; i < createdQuestions.length; i++) {
    const score = lowScores[i % lowScores.length];
    await prisma.assessmentResponse.create({
      data: {
        score,
        evidence: 'Evaluado en auditoría inicial',
        questionId: createdQuestions[i].id,
        caseId: theCase.id,
      },
    });
  }
  console.log(`Created ${createdQuestions.length} assessment responses`);

  // Create AssessmentResults
  for (const dimension of createdDimensions) {
    const dimQuestions = createdQuestions.filter(q => q.dimensionId === dimension.id);
    const responses = await prisma.assessmentResponse.findMany({
      where: {
        caseId: theCase.id,
        question: { dimensionId: dimension.id },
      },
    });

    const avgScore = responses.length > 0 ? responses.reduce((a, b) => a + b.score, 0) / responses.length : 0;
    const gap = 5.0 - avgScore;

    let maturityLevel = 'INICIAL';
    if (avgScore >= 1 && avgScore < 2) maturityLevel = 'BÁSICO';
    else if (avgScore >= 2 && avgScore < 3) maturityLevel = 'DEFINIDO';
    else if (avgScore >= 3 && avgScore < 4) maturityLevel = 'GESTIONADO';
    else if (avgScore >= 4) maturityLevel = 'OPTIMIZADO';

    await prisma.assessmentResult.create({
      data: {
        score: avgScore,
        targetScore: 5.0,
        gap,
        maturityLevel,
        dimensionId: dimension.id,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created assessment results');

  // Create Gaps
  const gaps = [
    {
      title: 'No existe comité de gobernanza de datos',
      description: 'Falta de estructura formal para la toma de decisiones en datos',
      severity: 'CRITICAL',
      dimensionId: createdDimensions.find(d => d.name === 'Gobierno')?.id || '',
    },
    {
      title: 'Gestión de incidentes informal',
      description: 'No hay procesos documentados para gestionar incidentes de datos',
      severity: 'HIGH',
      dimensionId: createdDimensions.find(d => d.name === 'Operación')?.id || '',
    },
    {
      title: 'Ausencia de política de calidad de datos',
      description: 'No existen estándares definidos ni herramientas de validación',
      severity: 'HIGH',
      dimensionId: createdDimensions.find(d => d.name === 'Calidad de Datos')?.id || '',
    },
    {
      title: 'Controles de acceso básicos y enfoque reactivo en seguridad',
      description: 'Acceso al sistemas principalmente por usuario/contraseña, sin auditoría regular',
      severity: 'CRITICAL',
      dimensionId: createdDimensions.find(d => d.name === 'Seguridad')?.id || '',
    },
    {
      title: 'Arquitectura de datos no documentada',
      description: 'No existe mapeo claro de flujos de datos entre sistemas',
      severity: 'MEDIUM',
      dimensionId: createdDimensions.find(d => d.name === 'Arquitectura')?.id || '',
    },
  ];

  for (const gap of gaps) {
    await prisma.gap.create({
      data: {
        title: gap.title,
        description: gap.description,
        severity: gap.severity,
        dimensionId: gap.dimensionId,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created gaps');

  // Create Recommendations
  const recommendations = [
    {
      title: 'Establecer comité de gobernanza de datos',
      description: 'Crear una estructura formal con roles definidos (DPO, Data Stewards, etc)',
      priority: 'CRITICAL',
      effort: 'MEDIUM',
      impact: 'HIGH',
      term: 'QUICK_WINS',
      frameworkId: createdFrameworks.find(f => f.name === 'COBIT 2019')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Gobierno')?.id,
    },
    {
      title: 'Implementar documentación de procesos de datos',
      description: 'Mapear y documentar todos los procesos del ciclo de vida de datos',
      priority: 'HIGH',
      effort: 'HIGH',
      impact: 'HIGH',
      term: 'FORMALIZATION',
      frameworkId: createdFrameworks.find(f => f.name === 'DAMA-DMBOK')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Procesos')?.id,
    },
    {
      title: 'Adoptar ISO 27001 para controles de seguridad',
      description: 'Implementar controles de acceso basados en roles y auditoría de accesos',
      priority: 'CRITICAL',
      effort: 'HIGH',
      impact: 'HIGH',
      term: 'FORMALIZATION',
      frameworkId: createdFrameworks.find(f => f.name === 'ISO 27001')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Seguridad')?.id,
    },
    {
      title: 'Definir política de calidad de datos',
      description: 'Establecer estándares, métricas y herramientas para monitoreo continuo',
      priority: 'HIGH',
      effort: 'MEDIUM',
      impact: 'MEDIUM',
      term: 'FORMALIZATION',
      frameworkId: createdFrameworks.find(f => f.name === 'ISO 8000')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Calidad de Datos')?.id,
    },
    {
      title: 'Desarrollar arquitectura de datos empresarial',
      description: 'Diseñar y documentar la arquitectura de datos futura',
      priority: 'MEDIUM',
      effort: 'HIGH',
      impact: 'MEDIUM',
      term: 'CONSOLIDATION',
      frameworkId: createdFrameworks.find(f => f.name === 'TOGAF')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Arquitectura')?.id,
    },
    {
      title: 'Implementar herramientas de gestión de incidentes',
      description: 'Adoptar plataforma para rastrear, gestionar y resolver incidentes de datos',
      priority: 'HIGH',
      effort: 'MEDIUM',
      impact: 'MEDIUM',
      term: 'FORMALIZATION',
      frameworkId: createdFrameworks.find(f => f.name === 'ITIL 4')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Operación')?.id,
    },
    {
      title: 'Auditoría de cumplimiento normativo',
      description: 'Evaluar cumplimiento con regulaciones de protección de datos',
      priority: 'HIGH',
      effort: 'MEDIUM',
      impact: 'MEDIUM',
      term: 'FORMALIZATION',
      frameworkId: createdFrameworks.find(f => f.name === 'COBIT 2019')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Cumplimiento')?.id,
    },
    {
      title: 'Establecer alineación estratégica de datos',
      description: 'Alinear iniciativas de datos con objetivos estratégicos de negocio',
      priority: 'MEDIUM',
      effort: 'MEDIUM',
      impact: 'HIGH',
      term: 'CONSOLIDATION',
      frameworkId: createdFrameworks.find(f => f.name === 'DCAM')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Estrategia')?.id,
    },
    {
      title: 'Implementar backup y recuperación de datos',
      description: 'Establecer política formal de backup con plan de recuperación probado',
      priority: 'CRITICAL',
      effort: 'MEDIUM',
      impact: 'HIGH',
      term: 'QUICK_WINS',
      frameworkId: createdFrameworks.find(f => f.name === 'COBIT 2019')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Seguridad')?.id,
    },
    {
      title: 'Capacitación en gobernanza de datos',
      description: 'Entrenar a equipos en mejores prácticas de gobernanza',
      priority: 'MEDIUM',
      effort: 'LOW',
      impact: 'MEDIUM',
      term: 'CONSOLIDATION',
      frameworkId: createdFrameworks.find(f => f.name === 'DAMA-DMBOK')?.id,
      dimensionId: createdDimensions.find(d => d.name === 'Gobierno')?.id,
    },
  ];

  for (const rec of recommendations) {
    await prisma.recommendation.create({
      data: {
        title: rec.title,
        description: rec.description,
        priority: rec.priority,
        effort: rec.effort,
        impact: rec.impact,
        term: rec.term,
        frameworkId: rec.frameworkId,
        dimensionId: rec.dimensionId,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created recommendations');

  // Create Roadmap Items
  const roadmapItems = [
    {
      phase: 'QUICK_WINS',
      title: 'Implementar backup automático',
      description: 'Configurar backup diario con almacenamiento redundante',
      ownerRole: 'DBA',
      timeframe: '2 semanas',
      dependency: 'Presupuesto aprobado',
      expectedResult: 'Sistema de backup 99% confiable',
      order: 1,
    },
    {
      phase: 'QUICK_WINS',
      title: 'Crear comité de gobernanza inicial',
      description: 'Definir roles: DPO, Data Stewards, Data Officers',
      ownerRole: 'CIO',
      timeframe: '1 semana',
      dependency: 'Decisión ejecutiva',
      expectedResult: 'Estructura formal de gobernanza',
      order: 2,
    },
    {
      phase: 'FORMALIZATION',
      title: 'Documentar procesos de datos',
      description: 'Crear flujos de datos y procedimientos operacionales',
      ownerRole: 'Data Architect',
      timeframe: '2 meses',
      dependency: 'Comité de gobernanza activo',
      expectedResult: 'Documentación completa de procesos',
      order: 1,
    },
    {
      phase: 'FORMALIZATION',
      title: 'Implementar controles de seguridad ISO 27001',
      description: 'Establecer roles, auditoría y monitoreo de accesos',
      ownerRole: 'CISO',
      timeframe: '3 meses',
      dependency: 'Presupuesto y recursos de seguridad',
      expectedResult: 'Cumplimiento parcial ISO 27001',
      order: 2,
    },
    {
      phase: 'CONSOLIDATION',
      title: 'Desarrollar arquitectura de datos',
      description: 'Diseñar arquitectura empresarial de datos futura',
      ownerRole: 'Enterprise Architect',
      timeframe: '3 meses',
      dependency: 'Procesos documentados',
      expectedResult: 'Plano arquitectónico validado',
      order: 1,
    },
    {
      phase: 'CONSOLIDATION',
      title: 'Implementar herramientas de gobernanza',
      description: 'Seleccionar e implementar plataforma de gobernanza',
      ownerRole: 'Data Steward',
      timeframe: '2 meses',
      dependency: 'Presupuesto disponible',
      expectedResult: 'Plataforma en producción',
      order: 2,
    },
    {
      phase: 'OPTIMIZATION',
      title: 'Optimizar procesos de datos',
      description: 'Automatizar flujos y mejorar calidad',
      ownerRole: 'Data Engineer',
      timeframe: 'Continuo',
      dependency: 'Arquitectura implementada',
      expectedResult: 'Reducción 50% en errores de datos',
      order: 1,
    },
    {
      phase: 'OPTIMIZATION',
      title: 'Certificación ISO 27001 completa',
      description: 'Obtener certificación formal de seguridad',
      ownerRole: 'CISO',
      timeframe: '6 meses',
      dependency: 'Controles implementados',
      expectedResult: 'Certificación ISO 27001 vigente',
      order: 2,
    },
  ];

  for (const item of roadmapItems) {
    await prisma.roadmapItem.create({
      data: {
        ...item,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created roadmap items');

  // Create Documents
  const documents = [
    {
      name: 'Política de Retención de Datos v1.0',
      type: 'PDF',
    },
    {
      name: 'Matriz de Riesgos de Datos',
      type: 'Excel',
    },
    {
      name: 'Procedimientos de Backup',
      type: 'Word',
    },
  ];

  for (const doc of documents) {
    await prisma.document.create({
      data: {
        ...doc,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created documents');

  // Create Objectives
  const objectives = [
    {
      description: 'Establecer comité de gobernanza de datos',
      isCompleted: false,
    },
    {
      description: 'Documentar todos los procesos de datos',
      isCompleted: false,
    },
    {
      description: 'Implementar controles de seguridad ISO 27001',
      isCompleted: false,
    },
  ];

  for (const obj of objectives) {
    await prisma.objective.create({
      data: {
        ...obj,
        caseId: theCase.id,
      },
    });
  }
  console.log('Created objectives');

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
