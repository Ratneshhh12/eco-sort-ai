"""Phase 2 complaints, complaint_history, and ai_classifications tables

Revision ID: 0002_phase2_complaints_and_ai
Revises: 0001_initial_auth
Create Date: 2026-12-01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_phase2_complaints_and_ai"
down_revision: Union[str, None] = "0001_initial_auth"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    complaint_status = sa.Enum(
        "pending",
        "under_review",
        "assigned",
        "in_progress",
        "resolution_submitted",
        "resolved",
        name="complaint_status",
    )
    complaint_priority = sa.Enum(
        "low",
        "medium",
        "high",
        "critical",
        name="complaint_priority",
    )

    op.create_table(
        "complaints",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("complaint_number", sa.String(length=32), nullable=False),
        sa.Column("citizen_id", sa.String(length=36), nullable=False),
        sa.Column("assigned_staff_id", sa.String(length=36), nullable=True),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("status", complaint_status, nullable=False),
        sa.Column("priority", complaint_priority, nullable=False),
        sa.Column("quantity_estimate", sa.String(length=80), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=False),
        sa.Column("ward", sa.String(length=80), nullable=False),
        sa.Column("landmark", sa.String(length=160), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("image_path", sa.String(length=500), nullable=True),
        sa.Column("resolution_notes", sa.Text(), nullable=True),
        sa.Column("resolution_image_path", sa.String(length=500), nullable=True),
        sa.Column("ai_predicted_category", sa.String(length=80), nullable=True),
        sa.Column("ai_confidence", sa.Float(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["citizen_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assigned_staff_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_complaints_complaint_number", "complaints", ["complaint_number"], unique=True)
    op.create_index("ix_complaints_citizen_id", "complaints", ["citizen_id"], unique=False)
    op.create_index("ix_complaints_category", "complaints", ["category"], unique=False)
    op.create_index("ix_complaints_status", "complaints", ["status"], unique=False)
    op.create_index("ix_complaints_ward", "complaints", ["ward"], unique=False)
    op.create_index("ix_complaints_created_at", "complaints", ["created_at"], unique=False)

    op.create_table(
        "complaint_history",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), nullable=False),
        sa.Column("previous_status", sa.String(length=40), nullable=True),
        sa.Column("new_status", sa.String(length=40), nullable=False),
        sa.Column("updated_by", sa.String(length=36), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["complaint_id"], ["complaints.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["updated_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_complaint_history_complaint_id", "complaint_history", ["complaint_id"], unique=False)
    op.create_index("ix_complaint_history_created_at", "complaint_history", ["created_at"], unique=False)

    op.create_table(
        "ai_classifications",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("image_path", sa.String(length=500), nullable=False),
        sa.Column("predicted_category", sa.String(length=80), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("model_version", sa.String(length=80), nullable=False),
        sa.Column("is_demo_mode", sa.Boolean(), nullable=False),
        sa.Column("user_correction", sa.String(length=80), nullable=True),
        sa.Column("feedback_notes", sa.String(length=300), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ai_classifications_user_id", "ai_classifications", ["user_id"], unique=False)
    op.create_index("ix_ai_classifications_created_at", "ai_classifications", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_ai_classifications_created_at", table_name="ai_classifications")
    op.drop_index("ix_ai_classifications_user_id", table_name="ai_classifications")
    op.drop_table("ai_classifications")
    op.drop_index("ix_complaint_history_created_at", table_name="complaint_history")
    op.drop_index("ix_complaint_history_complaint_id", table_name="complaint_history")
    op.drop_table("complaint_history")
    op.drop_index("ix_complaints_created_at", table_name="complaints")
    op.drop_index("ix_complaints_ward", table_name="complaints")
    op.drop_index("ix_complaints_status", table_name="complaints")
    op.drop_index("ix_complaints_category", table_name="complaints")
    op.drop_index("ix_complaints_citizen_id", table_name="complaints")
    op.drop_index("ix_complaints_complaint_number", table_name="complaints")
    op.drop_table("complaints")
