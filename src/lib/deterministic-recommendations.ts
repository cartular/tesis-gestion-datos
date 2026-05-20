export interface GapInput {
  dimension: string;
  indicator: string;
  currentLevel: number;
  targetLevel: number;
  gapValue: number;
}

export interface RecommendationOutput {
  title: string;
  actionableSteps: string[];
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  expectedImpact: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedEffort: 'HIGH' | 'MEDIUM' | 'LOW';
  dependencies: string[];
  isQuickWin: boolean;
}

interface Tactic {
  id: string;
  indicatorContext: string;
  targetLevel: number;
  actionableSteps: string[];
  expectedImpact: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedEffort: 'HIGH' | 'MEDIUM' | 'LOW';
  dependencies: string[];
}

export class DeterministicRecommendationEngine {
  private tacticsCatalog: Tactic[];

  constructor() {
    // Catálogo determinista hardcodeado (simulando BD o archivo maestro)
    this.tacticsCatalog = [
      {
        id: 'T-GOB-1',
        indicatorContext: 'Gobernanza',
        targetLevel: 2,
        actionableSteps: ['Identificar patrocinador ejecutivo', 'Mapear procesos informales actuales'],
        expectedImpact: 'HIGH',
        estimatedEffort: 'MEDIUM',
        dependencies: []
      },
      {
        id: 'T-GOB-2',
        indicatorContext: 'Gobernanza',
        targetLevel: 3,
        actionableSteps: ['Constituir comité formal de datos', 'Definir roles de Data Owner y Data Steward'],
        expectedImpact: 'HIGH',
        estimatedEffort: 'HIGH',
        dependencies: ['T-GOB-1']
      },
      {
        id: 'T-GOB-3',
        indicatorContext: 'Gobernanza',
        targetLevel: 4,
        actionableSteps: ['Establecer KPIs de gobernanza', 'Automatizar flujos de aprobación'],
        expectedImpact: 'MEDIUM',
        estimatedEffort: 'MEDIUM',
        dependencies: ['T-GOB-2']
      },
      {
        id: 'T-SEG-1',
        indicatorContext: 'Seguridad',
        targetLevel: 2,
        actionableSteps: ['Realizar inventario de accesos', 'Revocar cuentas huérfanas'],
        expectedImpact: 'HIGH',
        estimatedEffort: 'LOW',
        dependencies: []
      },
      {
        id: 'T-SEG-2',
        indicatorContext: 'Seguridad',
        targetLevel: 3,
        actionableSteps: ['Implementar control de acceso basado en roles (RBAC)', 'Documentar política de seguridad'],
        expectedImpact: 'HIGH',
        estimatedEffort: 'MEDIUM',
        dependencies: ['T-SEG-1']
      },
      {
        id: 'T-GES-1',
        indicatorContext: 'Gestión',
        targetLevel: 2,
        actionableSteps: ['Iniciar catálogo de datos básico', 'Definir reglas de calidad críticas'],
        expectedImpact: 'HIGH',
        estimatedEffort: 'MEDIUM',
        dependencies: []
      }
    ];
  }

  public analyzeGap(gap: GapInput): RecommendationOutput {
    // 1. Encontrar tácticas que cubren la brecha (solo aplicables al contexto de la dimensión actual)
    const contextName = this.mapDimensionToContext(gap.dimension);
    
    const applicableTactics = this.tacticsCatalog.filter(
      t => t.indicatorContext === contextName && 
           t.targetLevel > gap.currentLevel && 
           t.targetLevel <= gap.targetLevel
    );

    // Fallback genérico si no hay tácticas específicas mapeadas en el catálogo
    if (applicableTactics.length === 0) {
      return this.generateGenericRecommendation(gap);
    }

    // 2. Calcular prioridad y métricas agregadas
    const priority = this.calculatePriority(gap.gapValue);
    const expectedImpact = applicableTactics.some(t => t.expectedImpact === 'HIGH') ? 'HIGH' : 'MEDIUM';
    const estimatedEffort = applicableTactics.every(t => t.estimatedEffort === 'LOW') ? 'LOW' : 
                            applicableTactics.some(t => t.estimatedEffort === 'HIGH') ? 'HIGH' : 'MEDIUM';
    
    // Quick win: Impacto alto y esfuerzo no es alto
    const isQuickWin = (expectedImpact === 'HIGH' && estimatedEffort !== 'HIGH');

    // 3. Consolidar acciones
    const steps = applicableTactics.flatMap(t => t.actionableSteps);
    const deps = applicableTactics.flatMap(t => t.dependencies);

    return {
      title: `Plan de Remediación Estructurado: ${gap.indicator}`,
      actionableSteps: steps,
      priority,
      expectedImpact,
      estimatedEffort,
      dependencies: deps,
      isQuickWin,
    };
  }

  private calculatePriority(gapValue: number): 'CRITICAL' | 'HIGH' | 'MEDIUM' {
    if (gapValue >= 3) return 'CRITICAL';
    if (gapValue >= 2) return 'HIGH';
    return 'MEDIUM';
  }

  private mapDimensionToContext(dimensionName: string): string {
    if (dimensionName.includes('Gobernanza')) return 'Gobernanza';
    if (dimensionName.includes('Seguridad')) return 'Seguridad';
    if (dimensionName.includes('Gestión')) return 'Gestión';
    if (dimensionName.includes('Arquitectura')) return 'Arquitectura';
    return 'Procesos';
  }

  private generateGenericRecommendation(gap: GapInput): RecommendationOutput {
    const isCritical = gap.gapValue >= 3.0;
    return {
      title: `Estandarizar controles para: ${gap.indicator}`,
      actionableSteps: [
        'Documentar situación actual y cuellos de botella',
        'Diseñar política o procedimiento estándar'
      ],
      priority: isCritical ? 'CRITICAL' : (gap.gapValue >= 2 ? 'HIGH' : 'MEDIUM'),
      expectedImpact: 'MEDIUM',
      estimatedEffort: 'MEDIUM',
      dependencies: [],
      isQuickWin: false
    };
  }
}
