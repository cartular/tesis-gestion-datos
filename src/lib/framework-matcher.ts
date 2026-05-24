/**
 * framework-matcher.ts
 * Motor determinístico de recomendación de marcos de referencia.
 *
 * Algoritmo:
 * 1. Toma las brechas detectadas + objetivos estratégicos + metadatos del caso
 * 2. Aplica reglas explícitas de matching por dimensión, tipo de criterio, objetivo y regulaciones
 * 3. Calcula un score de relevancia por marco (0.0 - 1.0)
 * 4. Persiste los resultados en MatchedFramework, ordenados por relevancia
 */

import prisma from './db';

// ─────────────────────────────────────────────
//  TIPOS INTERNOS
// ─────────────────────────────────────────────
interface GapContext {
  gapId: string;
  dimensionName: string;
  severity: string;       // LOW | MEDIUM | HIGH | CRITICAL
  magnitude: number;      // targetLevel - currentLevel
  criterionType?: string; // POLICY | PROCESS | ROLE | METRIC | CONTROL
  domainName?: string;
}

interface ObjectiveContext {
  objectiveId: string;
  type: string;           // MATURITY_LEVEL | CERTIFICATION | DATA_QUALITY | etc.
  dimensionName?: string;
  targetLevel: number;
  priority: string;
}

interface CaseContext {
  caseId: string;
  orgSize?: string;        // MICRO | SMALL | MEDIUM | LARGE | ENTERPRISE
  dataRegulations?: string; // JSON serializado
  dataCriticality?: string;
  sector?: string;
}

interface FrameworkMatchResult {
  frameworkId: string;
  frameworkName: string;
  relevanceScore: number;   // 0.0 - 1.0
  matchReasons: string[];
  coveredGapIds: string[];
  priorityRank: number;
}

// ─────────────────────────────────────────────
//  REGLAS DE MATCHING
// ─────────────────────────────────────────────

interface MatchRule {
  id: string;
  description: string;
  frameworkKeywords: string[]; // Palabras clave del nombre del marco
  scoreBoost: number;          // Boost aplicado si la regla aplica
  condition: (gap: GapContext, objectives: ObjectiveContext[], caseCtx: CaseContext) => boolean;
}

const MATCH_RULES: MatchRule[] = [
  // ── SEGURIDAD + CERTIFICACIÓN ──
  {
    id: 'R-SEC-CERT',
    description: 'Brecha en Seguridad + Objetivo de Certificación → ISO 27001 es el marco indicado',
    frameworkKeywords: ['ISO 27001', 'ISO27001'],
    scoreBoost: 0.90,
    condition: (gap, objectives) =>
      gap.dimensionName.toLowerCase().includes('seguridad') &&
      objectives.some(o => o.type === 'CERTIFICATION'),
  },
  {
    id: 'R-SEC-RISK',
    description: 'Brecha en Seguridad/Riesgo → ISO 27001, NIST CSF, COBIT',
    frameworkKeywords: ['ISO 27001', 'NIST', 'COBIT'],
    scoreBoost: 0.85,
    condition: (gap) =>
      gap.dimensionName.toLowerCase().includes('seguridad') ||
      gap.dimensionName.toLowerCase().includes('riesgo') ||
      gap.dimensionName.toLowerCase().includes('ciberseguridad'),
  },

  // ── CALIDAD DE DATOS ──
  {
    id: 'R-QUALITY-METRICS',
    description: 'Brecha en Calidad + faltan Métricas/Procesos → DAMA-DMBOK, DMM, DCAM',
    frameworkKeywords: ['DAMA', 'DMBOK', 'DMM', 'DCAM'],
    scoreBoost: 0.80,
    condition: (gap) =>
      (gap.dimensionName.toLowerCase().includes('calidad') ||
       gap.dimensionName.toLowerCase().includes('dato')) &&
      (gap.criterionType === 'METRIC' || gap.criterionType === 'PROCESS' || !gap.criterionType),
  },

  // ── GOBERNANZA ──
  {
    id: 'R-GOV-ROLES',
    description: 'Brecha en Gobernanza + faltan Roles/Políticas → DAMA-DMBOK, DCAM, COBIT',
    frameworkKeywords: ['DAMA', 'DMBOK', 'DCAM', 'COBIT'],
    scoreBoost: 0.80,
    condition: (gap) =>
      gap.dimensionName.toLowerCase().includes('gobernanza') &&
      (gap.criterionType === 'ROLE' || gap.criterionType === 'POLICY' || !gap.criterionType),
  },
  {
    id: 'R-GOV-OBJ',
    description: 'Objetivo de Gobernanza → DAMA-DMBOK, DCAM',
    frameworkKeywords: ['DAMA', 'DMBOK', 'DCAM'],
    scoreBoost: 0.70,
    condition: (_, objectives) =>
      objectives.some(o => o.type === 'GOVERNANCE'),
  },

  // ── ARQUITECTURA E INTEGRACIÓN ──
  {
    id: 'R-ARCH-INTEGRATION',
    description: 'Brecha en Arquitectura/Integración → TOGAF, DAMA-DMBOK, DCAM',
    frameworkKeywords: ['TOGAF', 'DAMA', 'DMBOK', 'DCAM'],
    scoreBoost: 0.75,
    condition: (gap, objectives) =>
      gap.dimensionName.toLowerCase().includes('arquitectura') ||
      objectives.some(o => o.type === 'INTEGRATION'),
  },

  // ── PROCESOS Y OPERACIONES ──
  {
    id: 'R-PROC-COBIT',
    description: 'Brecha en Procesos/Operaciones → COBIT, ITIL',
    frameworkKeywords: ['COBIT', 'ITIL'],
    scoreBoost: 0.72,
    condition: (gap) =>
      gap.dimensionName.toLowerCase().includes('proceso') ||
      gap.dimensionName.toLowerCase().includes('operación') ||
      gap.dimensionName.toLowerCase().includes('operaciones'),
  },

  // ── REGULATORIA ──
  {
    id: 'R-REG-ISO',
    description: 'Regulación ISO 27001 aplicable → boostar ISO 27001',
    frameworkKeywords: ['ISO 27001'],
    scoreBoost: 0.60,
    condition: (_, __, caseCtx) => {
      const regs = parseRegulations(caseCtx.dataRegulations);
      return regs.some(r => r.toLowerCase().includes('iso 27001') || r.toLowerCase().includes('iso27001'));
    },
  },
  {
    id: 'R-REG-GDPR',
    description: 'Regulación GDPR/Privacy → COBIT, ISO 27001',
    frameworkKeywords: ['COBIT', 'ISO 27001'],
    scoreBoost: 0.55,
    condition: (_, __, caseCtx) => {
      const regs = parseRegulations(caseCtx.dataRegulations);
      return regs.some(r => r.toLowerCase().includes('gdpr') || r.toLowerCase().includes('privacidad'));
    },
  },

  // ── TAMAÑO ORGANIZACIONAL ──
  {
    id: 'R-LARGE-COBIT',
    description: 'Organización grande con múltiples brechas → COBIT es muy aplicable',
    frameworkKeywords: ['COBIT'],
    scoreBoost: 0.40,
    condition: (_, __, caseCtx) =>
      caseCtx.orgSize === 'LARGE' || caseCtx.orgSize === 'ENTERPRISE',
  },
  {
    id: 'R-SMALL-AVOID-COMPLEX',
    description: 'Organización pequeña → TOGAF y COBIT son muy complejos, penalizar',
    frameworkKeywords: ['TOGAF', 'COBIT'],
    scoreBoost: -0.30, // Penalización
    condition: (_, __, caseCtx) =>
      caseCtx.orgSize === 'MICRO' || caseCtx.orgSize === 'SMALL',
  },

  // ── CRITICIDAD ALTA ──
  {
    id: 'R-CRITICAL-DATA',
    description: 'Criticidad alta de datos → ISO 27001, COBIT',
    frameworkKeywords: ['ISO 27001', 'COBIT'],
    scoreBoost: 0.35,
    condition: (_, __, caseCtx) =>
      caseCtx.dataCriticality === 'HIGH' || caseCtx.dataCriticality === 'CRITICAL',
  },

  // ── OBJETIVO DATA-DRIVEN / CULTURA ──
  {
    id: 'R-DATA-CULTURE',
    description: 'Objetivo de cultura data-driven → DAMA-DMBOK, DMM',
    frameworkKeywords: ['DAMA', 'DMBOK', 'DMM'],
    scoreBoost: 0.50,
    condition: (_, objectives) =>
      objectives.some(o => o.type === 'DATA_CULTURE' || o.type === 'DATA_QUALITY'),
  },
];

// ─────────────────────────────────────────────
//  UTILIDADES
// ─────────────────────────────────────────────

function parseRegulations(dataRegulations?: string | null): string[] {
  if (!dataRegulations) return [];
  try {
    return JSON.parse(dataRegulations);
  } catch {
    return dataRegulations.split(',').map(s => s.trim());
  }
}

function frameworkMatchesKeyword(frameworkName: string, keywords: string[]): boolean {
  const name = frameworkName.toUpperCase();
  return keywords.some(kw => name.includes(kw.toUpperCase()));
}

// ─────────────────────────────────────────────
//  MOTOR PRINCIPAL
// ─────────────────────────────────────────────

export async function runFrameworkMatching(caseId: string): Promise<FrameworkMatchResult[]> {
  // 1. Cargar contexto completo del caso
  const caseData = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      gaps: { include: { dimension: true } },
      strategicObjectives: { include: { dimension: true } },
    },
  });

  if (!caseData) throw new Error(`Caso ${caseId} no encontrado`);

  // 2. Cargar todos los marcos activos
  const frameworks = await prisma.framework.findMany({
    where: { isActive: true, status: 'PUBLISHED' },
    include: { affinities: { include: { dimension: true } } },
  });

  if (frameworks.length === 0) {
    console.warn('No hay marcos publicados en la base de datos. Omitiendo matching.');
    return [];
  }

  // 3. Preparar contextos
  const gapContexts: GapContext[] = caseData.gaps.map(g => ({
    gapId: g.id,
    dimensionName: g.dimension.name,
    severity: g.severity,
    magnitude: g.magnitude,
    criterionType: g.criterionType ?? undefined,
    domainName: g.domainName ?? undefined,
  }));

  const objectiveContexts: ObjectiveContext[] = caseData.strategicObjectives.map(o => ({
    objectiveId: o.id,
    type: o.type,
    dimensionName: o.dimension?.name,
    targetLevel: o.targetLevel,
    priority: o.priority,
  }));

  const caseContext: CaseContext = {
    caseId,
    orgSize: caseData.orgSize ?? undefined,
    dataRegulations: caseData.dataRegulations ?? undefined,
    dataCriticality: caseData.dataCriticality ?? undefined,
    sector: caseData.sector ?? undefined,
  };

  // 4. Calcular score por marco
  const frameworkScores: Record<string, { score: number; reasons: string[]; coveredGaps: string[] }> = {};

  for (const framework of frameworks) {
    let totalScore = 0;
    const reasons: string[] = [];
    const coveredGaps: Set<string> = new Set();

    // 4a. Score base por afinidad de dimensiones (existente, normalizado)
    for (const gap of gapContexts) {
      const affinity = framework.affinities.find(
        a => a.dimension.name.toLowerCase() === gap.dimensionName.toLowerCase()
      );
      if (affinity && affinity.affinity > 0) {
        const affinityBoost = (affinity.affinity / 5.0) * 0.3; // max 0.3 desde afinidades
        totalScore += affinityBoost;
        coveredGaps.add(gap.gapId);
      }
    }

    // 4b. Aplicar reglas de matching explícitas
    for (const gap of gapContexts) {
      for (const rule of MATCH_RULES) {
        if (frameworkMatchesKeyword(framework.name, rule.frameworkKeywords)) {
          if (rule.condition(gap, objectiveContexts, caseContext)) {
            totalScore += rule.scoreBoost;
            if (!reasons.includes(rule.description)) {
              reasons.push(rule.description);
            }
            if (rule.scoreBoost > 0) {
              coveredGaps.add(gap.gapId);
            }
          }
        }
      }
    }

    // 4c. Reglas que no dependen de un gap específico (globales)
    for (const rule of MATCH_RULES) {
      if (frameworkMatchesKeyword(framework.name, rule.frameworkKeywords)) {
        // Solo aplicar reglas que no dependen de una brecha puntual
        const isGlobalRule = ['R-REG-ISO', 'R-REG-GDPR', 'R-LARGE-COBIT', 'R-SMALL-AVOID-COMPLEX',
          'R-CRITICAL-DATA', 'R-DATA-CULTURE', 'R-GOV-OBJ'].includes(rule.id);
        if (isGlobalRule && rule.condition({ gapId: '', dimensionName: '', severity: '', magnitude: 0 }, objectiveContexts, caseContext)) {
          totalScore += rule.scoreBoost;
          if (!reasons.includes(rule.description)) {
            reasons.push(rule.description);
          }
        }
      }
    }

    // 4d. Penalizar marcos sin ninguna afinidad ni regla aplicada
    if (totalScore <= 0) continue;

    // Normalizar a 0.0 - 1.0
    const normalizedScore = Math.min(1.0, Math.max(0.0, totalScore));

    frameworkScores[framework.id] = {
      score: normalizedScore,
      reasons,
      coveredGaps: Array.from(coveredGaps),
    };
  }

  // 5. Ordenar por score y asignar ranking
  const sorted = Object.entries(frameworkScores)
    .sort(([, a], [, b]) => b.score - a.score)
    .slice(0, 5); // Top 5 marcos

  // 6. Persistir en MatchedFramework
  await prisma.matchedFramework.deleteMany({ where: { caseId } });

  const results: FrameworkMatchResult[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const [frameworkId, data] = sorted[i];
    const framework = frameworks.find(f => f.id === frameworkId)!;

    const matchReason = data.reasons.length > 0
      ? data.reasons.slice(0, 2).join('. ') // Máx 2 razones en el campo
      : `Relevancia por afinidad con las dimensiones evaluadas`;

    await prisma.matchedFramework.create({
      data: {
        caseId,
        frameworkId,
        relevanceScore: Math.round(data.score * 100) / 100,
        matchReason,
        gapsCovered: JSON.stringify(data.coveredGaps),
        priorityRank: i + 1,
        isManuallySelected: false,
      },
    });

    results.push({
      frameworkId,
      frameworkName: framework.name,
      relevanceScore: data.score,
      matchReasons: data.reasons,
      coveredGapIds: data.coveredGaps,
      priorityRank: i + 1,
    });
  }

  return results;
}
