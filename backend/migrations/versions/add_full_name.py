from alembic import op
import sqlalchemy as sa

revision = "add_full_name"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("full_name", sa.String(length=150), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("users", "full_name")
