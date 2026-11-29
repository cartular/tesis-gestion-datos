"""pesos de factores de adecuacion (Anexo B.9)

Revision ID: c7a1f3e9d2b5
Revises: b540020bab31
Create Date: 2026-11-29 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c7a1f3e9d2b5'
down_revision: Union[str, None] = 'b540020bab31'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Datos del relevamiento usados para la ponderación de factores de
    # adecuación (apartado 4.8.1 / Anexo B.9, Tabla B.29). Quedan NULL en las
    # organizaciones ya existentes: el factor correspondiente conserva el
    # nivel 2 ("sustento parcial") hasta que se complete el dato.
    op.add_column('organizaciones', sa.Column('cantidad_sedes', sa.Integer(), nullable=True))
    op.add_column('organizaciones', sa.Column('opera_en_mas_de_un_pais', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('cantidad_sistemas_criticos', sa.Integer(), nullable=True))
    op.add_column('organizaciones', sa.Column('intercambios_automatizados', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('conviven_sistemas_heredados_y_nube', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('organismo_control_audita', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('certificacion_exigida', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('trata_datos_sensibles', sa.Boolean(), nullable=True))
    op.add_column('organizaciones', sa.Column('personal_gestion_datos', sa.Integer(), nullable=True))
    op.add_column('organizaciones', sa.Column('presupuesto_asignado', sa.Boolean(), nullable=True))

    # Ajustes del consultor al nivel de un factor (justificación obligatoria,
    # trazabilidad entre nivel de regla y nivel ajustado).
    op.add_column('evaluaciones', sa.Column('ajustes_pesos_json', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('evaluaciones', 'ajustes_pesos_json')
    op.drop_column('organizaciones', 'presupuesto_asignado')
    op.drop_column('organizaciones', 'personal_gestion_datos')
    op.drop_column('organizaciones', 'trata_datos_sensibles')
    op.drop_column('organizaciones', 'certificacion_exigida')
    op.drop_column('organizaciones', 'organismo_control_audita')
    op.drop_column('organizaciones', 'conviven_sistemas_heredados_y_nube')
    op.drop_column('organizaciones', 'intercambios_automatizados')
    op.drop_column('organizaciones', 'cantidad_sistemas_criticos')
    op.drop_column('organizaciones', 'opera_en_mas_de_un_pais')
    op.drop_column('organizaciones', 'cantidad_sedes')
