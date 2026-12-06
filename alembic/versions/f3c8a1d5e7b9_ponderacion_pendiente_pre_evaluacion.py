"""ponderacion pendiente antes de la evaluacion final

Revision ID: f3c8a1d5e7b9
Revises: e9f1b7c3a5d2
Create Date: 2026-12-06 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f3c8a1d5e7b9'
down_revision: Union[str, None] = 'e9f1b7c3a5d2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Pesos y detalle del paso rápido de ponderación (sin IA), calculados
    # antes de disparar la evaluación final. Ver EstadoEvaluacion.
    # PONDERACION_PENDIENTE y app/core/orchestrator.calcular_ponderacion.
    op.add_column('evaluaciones', sa.Column('pesos_pendientes_json', sa.Text(), nullable=True))
    op.add_column('evaluaciones', sa.Column('detalle_pesos_pendiente_json', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('evaluaciones', 'detalle_pesos_pendiente_json')
    op.drop_column('evaluaciones', 'pesos_pendientes_json')
