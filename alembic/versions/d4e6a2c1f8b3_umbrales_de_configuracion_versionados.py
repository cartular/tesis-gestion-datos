"""umbrales de configuracion versionados (apartado 4.8.3 / Anexo B.9)

Revision ID: d4e6a2c1f8b3
Revises: c7a1f3e9d2b5
Create Date: 2026-11-29 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4e6a2c1f8b3'
down_revision: Union[str, None] = 'c7a1f3e9d2b5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'parametros_configuracion',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('clave', sa.String(length=64), nullable=False),
        sa.Column('valor', sa.Float(), nullable=False),
        sa.Column('nota', sa.Text(), nullable=True),
        sa.Column('creado_por', sa.String(length=32), nullable=True),
        sa.Column('creado_en', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_parametros_configuracion_clave'), 'parametros_configuracion', ['clave'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_parametros_configuracion_clave'), table_name='parametros_configuracion')
    op.drop_table('parametros_configuracion')
