"""Phase 3 municipal operations: wards, staff profiles, assignments, resolutions, notifications

Revision ID: 0003_phase3_municipal_operations
Revises: 0002_phase2_complaints_and_ai
Create Date: 2026-12-01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_phase3_municipal_operations"
down_revision: Union[str, None] = "0002_phase2_complaints_and_ai"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "wards",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("ward_number", sa.String(length=32), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("boundary_geojson", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_wards_ward_number", "wards", ["ward_number"], unique=True)

    op.create_table(
        "staff_profiles",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("staff_code", sa.String(length=32), nullable=False),
        sa.Column("ward_id", sa.String(length=36), nullable=True),
        sa.Column("availability", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["ward_id"], ["wards.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_staff_profiles_user_id", "staff_profiles", ["user_id"], unique=True)
    op.create_index("ix_staff_profiles_staff_code", "staff_profiles", ["staff_code"], unique=True)
    op.create_index("ix_staff_profiles_ward_id", "staff_profiles", ["ward_id"], unique=False)

    op.add_column("complaints", sa.Column("ward_id", sa.String(length=36), nullable=True))
    op.add_column("complaints", sa.Column("admin_notes", sa.Text(), nullable=True))
    op.create_index("ix_complaints_ward_id", "complaints", ["ward_id"], unique=False)

    assignment_status = sa.Enum(
        "assigned",
        "accepted",
        "in_progress",
        "completed",
        "reassigned",
        "unable_to_resolve",
        name="assignment_status",
    )
    complaint_priority = sa.Enum(
        "low",
        "medium",
        "high",
        "critical",
        name="complaint_priority",
    )
    op.create_table(
        "assignments",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), nullable=False),
        sa.Column("staff_id", sa.String(length=36), nullable=False),
        sa.Column("assigned_by", sa.String(length=36), nullable=True),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("priority", complaint_priority, nullable=False),
        sa.Column("instructions", sa.Text(), nullable=True),
        sa.Column("status", assignment_status, nullable=False),
        sa.Column("unable_reason", sa.Text(), nullable=True),
        sa.Column("reassignment_requested", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["complaint_id"], ["complaints.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["staff_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["assigned_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assignments_complaint_id", "assignments", ["complaint_id"], unique=False)
    op.create_index("ix_assignments_staff_id", "assignments", ["staff_id"], unique=False)
    op.create_index("ix_assignments_status", "assignments", ["status"], unique=False)

    op.create_table(
        "assignment_history",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("assignment_id", sa.String(length=36), nullable=False),
        sa.Column("previous_staff_id", sa.String(length=36), nullable=True),
        sa.Column("new_staff_id", sa.String(length=36), nullable=True),
        sa.Column("changed_by", sa.String(length=36), nullable=True),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["assignment_id"], ["assignments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["previous_staff_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["new_staff_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["changed_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assignment_history_assignment_id", "assignment_history", ["assignment_id"], unique=False)

    verification_status = sa.Enum(
        "pending_review",
        "approved",
        "rejected",
        "evidence_requested",
        name="verification_status",
    )
    op.create_table(
        "complaint_resolutions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("complaint_id", sa.String(length=36), nullable=False),
        sa.Column("staff_id", sa.String(length=36), nullable=True),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("completion_image_path", sa.String(length=500), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("verification_status", verification_status, nullable=False),
        sa.Column("verified_by", sa.String(length=36), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["complaint_id"], ["complaints.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["staff_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_complaint_resolutions_complaint_id", "complaint_resolutions", ["complaint_id"], unique=False)

    op.create_table(
        "notifications",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=60), nullable=False),
        sa.Column("related_complaint_id", sa.String(length=36), nullable=True),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"], unique=False)
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("complaint_resolutions")
    op.drop_table("assignment_history")
    op.drop_table("assignments")
    op.drop_index("ix_complaints_ward_id", table_name="complaints")
    op.drop_column("complaints", "admin_notes")
    op.drop_column("complaints", "ward_id")
    op.drop_table("staff_profiles")
    op.drop_table("wards")
