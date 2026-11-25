"""Phase 3 production loop: purchases, stock_balances, production_runs, consumptions, wastage, costs

Revision ID: 0004_phase3_production_loop
Revises: 0003_phase2_sales_loop
Create Date: 2026-11-25 23:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_phase3_production_loop"
down_revision: Union[str, None] = "0003_phase2_sales_loop"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("company_settings") as batch_op:
        batch_op.add_column(
            sa.Column(
                "production_variance_tolerance",
                sa.Numeric(precision=5, scale=2),
                nullable=False,
                server_default="3.00",
            )
        )

    with op.batch_alter_table("stock_movements") as batch_op:
        batch_op.add_column(
            sa.Column("unit_cost", sa.Numeric(precision=12, scale=4), nullable=False, server_default="0.0000")
        )
        batch_op.add_column(
            sa.Column("total_cost", sa.Numeric(precision=14, scale=2), nullable=False, server_default="0.00")
        )

    op.create_table(
        "stock_balances",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("item_type", sa.String(length=30), nullable=False),
        sa.Column("item_id", sa.String(length=36), nullable=False),
        sa.Column("current_quantity", sa.Numeric(precision=14, scale=4), nullable=False),
        sa.Column("weighted_avg_cost", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("unit", sa.String(length=20), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("item_type", "item_id", name="uq_stock_balances_item"),
    )
    op.create_index(op.f("ix_stock_balances_item_id"), "stock_balances", ["item_id"], unique=False)
    op.create_index(op.f("ix_stock_balances_item_type"), "stock_balances", ["item_type"], unique=False)

    op.create_table(
        "purchases",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("purchase_number", sa.String(length=40), nullable=False),
        sa.Column("supplier_id", sa.String(length=36), nullable=False),
        sa.Column("purchase_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("subtotal", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("tax_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", sa.String(length=36), nullable=True),
        sa.Column("posted_by", sa.String(length=36), nullable=True),
        sa.Column("posted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelled_by", sa.String(length=36), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["cancelled_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["posted_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("purchase_number"),
    )
    op.create_index(op.f("ix_purchases_purchase_date"), "purchases", ["purchase_date"], unique=False)
    op.create_index(op.f("ix_purchases_purchase_number"), "purchases", ["purchase_number"], unique=True)
    op.create_index(op.f("ix_purchases_status"), "purchases", ["status"], unique=False)
    op.create_index(op.f("ix_purchases_supplier_id"), "purchases", ["supplier_id"], unique=False)

    op.create_table(
        "purchase_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("purchase_id", sa.String(length=36), nullable=False),
        sa.Column("material_type", sa.String(length=20), nullable=False),
        sa.Column("material_id", sa.String(length=36), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("unit", sa.String(length=20), nullable=False),
        sa.Column("unit_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("tax_rate", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("taxable_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("tax_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("batch_number", sa.String(length=50), nullable=True),
        sa.Column("expiry_date", sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_purchase_items_material_id"), "purchase_items", ["material_id"], unique=False)
    op.create_index(op.f("ix_purchase_items_material_type"), "purchase_items", ["material_type"], unique=False)
    op.create_index(op.f("ix_purchase_items_purchase_id"), "purchase_items", ["purchase_id"], unique=False)

    op.create_table(
        "production_runs",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("production_number", sa.String(length=40), nullable=False),
        sa.Column("product_id", sa.String(length=36), nullable=False),
        sa.Column("bom_id", sa.String(length=36), nullable=False),
        sa.Column("production_date", sa.Date(), nullable=False),
        sa.Column("batch_count", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("planned_output", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("actual_good_output", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("wastage_output", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("output_unit", sa.String(length=20), nullable=False),
        sa.Column("yield_percentage", sa.Numeric(precision=7, scale=2), nullable=False),
        sa.Column("yield_variance_pct", sa.Numeric(precision=7, scale=2), nullable=False),
        sa.Column("yield_flagged", sa.Boolean(), nullable=False),
        sa.Column("total_material_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_packaging_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_overhead_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("total_production_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("cost_per_packet", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("valuation_method", sa.String(length=50), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", sa.String(length=36), nullable=True),
        sa.Column("posted_by", sa.String(length=36), nullable=True),
        sa.Column("posted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelled_by", sa.String(length=36), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
        sa.ForeignKeyConstraint(["bom_id"], ["boms.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["cancelled_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["posted_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("production_number"),
    )
    op.create_index(op.f("ix_production_runs_bom_id"), "production_runs", ["bom_id"], unique=False)
    op.create_index(op.f("ix_production_runs_product_id"), "production_runs", ["product_id"], unique=False)
    op.create_index(op.f("ix_production_runs_production_date"), "production_runs", ["production_date"], unique=False)
    op.create_index(op.f("ix_production_runs_production_number"), "production_runs", ["production_number"], unique=True)
    op.create_index(op.f("ix_production_runs_status"), "production_runs", ["status"], unique=False)

    op.create_table(
        "production_consumptions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("production_run_id", sa.String(length=36), nullable=False),
        sa.Column("material_type", sa.String(length=20), nullable=False),
        sa.Column("material_id", sa.String(length=36), nullable=False),
        sa.Column("material_name", sa.String(length=200), nullable=False),
        sa.Column("planned_quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("actual_quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("damaged_quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("unit", sa.String(length=20), nullable=False),
        sa.Column("variance_quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("variance_percentage", sa.Numeric(precision=7, scale=2), nullable=False),
        sa.Column("is_flagged", sa.Boolean(), nullable=False),
        sa.Column("unit_cost", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("total_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.ForeignKeyConstraint(["production_run_id"], ["production_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_production_consumptions_material_id"), "production_consumptions", ["material_id"], unique=False)
    op.create_index(op.f("ix_production_consumptions_material_type"), "production_consumptions", ["material_type"], unique=False)
    op.create_index(op.f("ix_production_consumptions_production_run_id"), "production_consumptions", ["production_run_id"], unique=False)

    op.create_table(
        "production_wastage",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("production_run_id", sa.String(length=36), nullable=False),
        sa.Column("material_type", sa.String(length=20), nullable=False),
        sa.Column("material_id", sa.String(length=36), nullable=False),
        sa.Column("material_name", sa.String(length=200), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("unit", sa.String(length=20), nullable=False),
        sa.Column("reason", sa.String(length=255), nullable=True),
        sa.ForeignKeyConstraint(["production_run_id"], ["production_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_production_wastage_production_run_id"), "production_wastage", ["production_run_id"], unique=False)

    op.create_table(
        "production_costs",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("production_run_id", sa.String(length=36), nullable=False),
        sa.Column("labour_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("gas_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("power_cost", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("other_overhead", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.ForeignKeyConstraint(["production_run_id"], ["production_runs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("production_run_id"),
    )
    op.create_index(op.f("ix_production_costs_production_run_id"), "production_costs", ["production_run_id"], unique=True)


def downgrade() -> None:
    op.drop_table("production_costs")
    op.drop_table("production_wastage")
    op.drop_table("production_consumptions")
    op.drop_table("production_runs")
    op.drop_table("purchase_items")
    op.drop_table("purchases")
    op.drop_table("stock_balances")
    with op.batch_alter_table("stock_movements") as batch_op:
        batch_op.drop_column("total_cost")
        batch_op.drop_column("unit_cost")
    with op.batch_alter_table("company_settings") as batch_op:
        batch_op.drop_column("production_variance_tolerance")
