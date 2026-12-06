"""numero secuencial de evaluacion por organizacion

Revision ID: a1d4f8c2b6e3
Revises: f3c8a1d5e7b9
Create Date: 2026-12-06 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1d4f8c2b6e3'
down_revision: Union[str, None] = 'f3c8a1d5e7b9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('evaluaciones', sa.Column('numero', sa.Integer(), nullable=False, server_default='0'))

    # Backfill: numera las evaluaciones ya existentes según el orden de
    # creación dentro de cada organización (1, 2, 3…), para que no queden
    # todas en 0.
    conn = op.get_bind()
    organizaciones = conn.execute(sa.text("SELECT DISTINCT organizacion_id FROM evaluaciones")).scalars().all()
    for org_id in organizaciones:
        filas = conn.execute(
            sa.text("SELECT id FROM evaluaciones WHERE organizacion_id = :org_id ORDER BY creado_en"),
            {"org_id": org_id},
        ).scalars().all()
        for i, ev_id in enumerate(filas, start=1):
            conn.execute(
                sa.text("UPDATE evaluaciones SET numero = :numero WHERE id = :ev_id"),
                {"numero": i, "ev_id": ev_id},
            )


def downgrade() -> None:
    op.drop_column('evaluaciones', 'numero')
