"""base de conocimiento de marcos (5.7.2 / Anexo C.1)

Revision ID: e9f1b7c3a5d2
Revises: d4e6a2c1f8b3
Create Date: 2026-11-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e9f1b7c3a5d2'
down_revision: Union[str, None] = 'd4e6a2c1f8b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'marcos',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('nombre', sa.String(length=255), nullable=False),
        sa.Column('tipo', sa.String(length=255), nullable=False),
        sa.Column('descripcion_breve', sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'versiones_marco',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('marco_id', sa.String(length=32), nullable=False),
        sa.Column('version', sa.String(length=120), nullable=False),
        sa.Column('estado', sa.String(length=16), nullable=False),
        sa.Column('complejidad_adopcion', sa.String(length=16), nullable=False),
        sa.Column('dependencia_tecnologica', sa.String(length=16), nullable=False),
        sa.Column('foco_normativo', sa.String(length=16), nullable=False),
        sa.Column('esfuerzo_recursos', sa.String(length=16), nullable=False),
        sa.Column('permite_certificacion', sa.Boolean(), nullable=False),
        sa.Column('aplicable_pyme', sa.Boolean(), nullable=False),
        sa.Column('fuentes_json', sa.Text(), nullable=False),
        sa.Column('creado_en', sa.DateTime(), nullable=False),
        sa.Column('creado_por', sa.String(length=32), nullable=True),
        sa.ForeignKeyConstraint(['marco_id'], ['marcos.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_versiones_marco_marco_id'), 'versiones_marco', ['marco_id'], unique=False)

    op.create_table(
        'cobertura_version_marco',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('version_marco_id', sa.String(length=32), nullable=False),
        sa.Column('capacidad_id', sa.String(length=64), nullable=False),
        sa.Column('nivel', sa.String(length=16), nullable=False),
        sa.ForeignKeyConstraint(['version_marco_id'], ['versiones_marco.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('version_marco_id', 'capacidad_id', name='uq_cobertura_capacidad'),
    )
    op.create_index(
        op.f('ix_cobertura_version_marco_version_marco_id'), 'cobertura_version_marco', ['version_marco_id'], unique=False
    )

    op.create_table(
        'correcciones_version_marco',
        sa.Column('id', sa.String(length=32), nullable=False),
        sa.Column('version_marco_id', sa.String(length=32), nullable=False),
        sa.Column('campo', sa.String(length=64), nullable=False),
        sa.Column('valor_anterior', sa.Text(), nullable=False),
        sa.Column('valor_nuevo', sa.Text(), nullable=False),
        sa.Column('usuario_id', sa.String(length=32), nullable=True),
        sa.Column('creado_en', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['version_marco_id'], ['versiones_marco.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(
        op.f('ix_correcciones_version_marco_version_marco_id'), 'correcciones_version_marco', ['version_marco_id'], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_correcciones_version_marco_version_marco_id'), table_name='correcciones_version_marco')
    op.drop_table('correcciones_version_marco')
    op.drop_index(op.f('ix_cobertura_version_marco_version_marco_id'), table_name='cobertura_version_marco')
    op.drop_table('cobertura_version_marco')
    op.drop_index(op.f('ix_versiones_marco_marco_id'), table_name='versiones_marco')
    op.drop_table('versiones_marco')
    op.drop_table('marcos')
