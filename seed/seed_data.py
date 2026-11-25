"""
O2A Seed Data Script
Run from project root: python -m seed.seed_data
"""
from __future__ import annotations

import os
import sys
from datetime import date
from decimal import Decimal
from uuid import uuid4

BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.database import Base, SessionLocal, engine
from app.core.security import get_password_hash
from app.models.bom import BOM, BOMItem
from app.models.company_settings import CompanySettings
from app.models.customer import Customer
from app.models.packaging_material import PackagingMaterial
from app.models.product import Product, ProductPrice
from app.models.purchase import Purchase, PurchaseItem
from app.models.raw_material import RawMaterial
from app.models.stock_movement import StockMovement
from app.models.supplier import Supplier
from app.models.user import Role, User, UserRole
from app.services import stock_service


def _seed_phase3_opening_and_purchase(db) -> bool:
    added = False
    flour = db.query(RawMaterial).filter(RawMaterial.material_code == "RM-001").first()
    oil = db.query(RawMaterial).filter(RawMaterial.material_code == "RM-002").first()
    spice = db.query(RawMaterial).filter(RawMaterial.material_code == "RM-003").first()
    pouch = db.query(PackagingMaterial).filter(PackagingMaterial.material_code == "PKG-001").first()
    carton = db.query(PackagingMaterial).filter(PackagingMaterial.material_code == "PKG-003").first()
    murukku = db.query(Product).filter(Product.product_code == "MUR-200").first()

    # Seed raw & packaging opening stock if missing
    if flour and not db.query(StockMovement).filter(StockMovement.item_type == "RAW_MATERIAL").first():
        opening_materials = [
            ("RAW_MATERIAL", flour.id, Decimal("100"), "kg", Decimal("45.00"), "Opening balance: 100 kg Flour @ Rs 45/kg"),
            ("RAW_MATERIAL", oil.id, Decimal("30"), "L", Decimal("140.00"), "Opening balance: 30 L Cooking Oil @ Rs 140/L"),
            ("RAW_MATERIAL", spice.id, Decimal("5"), "kg", Decimal("200.00"), "Opening balance: 5 kg Spice Mix @ Rs 200/kg"),
            ("PACKAGING", pouch.id, Decimal("500"), "piece", Decimal("2.50"), "Opening balance: 500 x 200g Pouch @ Rs 2.50"),
            ("PACKAGING", carton.id, Decimal("30"), "piece", Decimal("15.00"), "Opening balance: 30 x Carton @ Rs 15.00"),
        ]
        for item_type, item_id, qty, unit, cost, note in opening_materials:
            if item_id:
                stock_service.record_stock_movement(
                    db=db,
                    item_type=item_type,
                    item_id=item_id,
                    movement_type="OPENING_BALANCE",
                    quantity=qty,
                    unit=unit,
                    unit_cost=cost,
                    source_type="SEED",
                    notes=note,
                    commit=False,
                )
        added = True

    # Ensure Murukku FG opening stock exists (50 packets opening before benchmark production)
    if murukku and not db.query(StockMovement).filter(
        StockMovement.item_type == "FINISHED_GOOD",
        StockMovement.item_id == murukku.id,
    ).first():
        stock_service.record_stock_movement(
            db=db,
            item_type="FINISHED_GOOD",
            item_id=murukku.id,
            movement_type="OPENING_BALANCE",
            quantity=Decimal("50"),
            unit="packet",
            unit_cost=Decimal("31.54"),
            source_type="SEED",
            notes="Opening balance: 50 packets Murukku 200 g",
            commit=False,
        )
        added = True

    # Seed benchmark DRAFT Purchase: 60 kg Flour @ Rs 45/kg ready to inspect & post
    sup1 = db.query(Supplier).filter(Supplier.supplier_code == "SUP-001").first()
    if flour and sup1 and not db.query(Purchase).first():
        po = Purchase(
            id=str(uuid4()),
            purchase_number="PO-2026-000001",
            supplier_id=sup1.id,
            purchase_date=date.today(),
            status="DRAFT",
            subtotal=Decimal("2700.00"),
            tax_amount=Decimal("0.00"),
            total_amount=Decimal("2700.00"),
            notes="Benchmark Flour purchase (60 kg @ Rs 45/kg) — Post to receive into stock",
        )
        db.add(po)
        db.flush()
        db.add(
            PurchaseItem(
                id=str(uuid4()),
                purchase_id=po.id,
                material_type="RAW_MATERIAL",
                material_id=flour.id,
                quantity=Decimal("60.0000"),
                unit="kg",
                unit_price=Decimal("45.00"),
                tax_rate=Decimal("0.00"),
                taxable_amount=Decimal("2700.00"),
                tax_amount=Decimal("0.00"),
                total_amount=Decimal("2700.00"),
                batch_number="FLR-2026-01",
            )
        )
        added = True

    return added


def seed() -> None:
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        if db.query(Role).first():
            added = False
            if not db.query(CompanySettings).first():
                db.add(
                    CompanySettings(
                        id=str(uuid4()),
                        company_name="O2A Foods Pvt. Ltd.",
                        company_address="Plot 14, SIDCO Food Industrial Park, Chennai, Tamil Nadu - 600098",
                        company_state="Tamil Nadu",
                        company_state_code="33",
                        company_gstin="33AABCO1234F1Z5",
                        invoice_prefix="INV",
                        financial_year="2026-27",
                        production_variance_tolerance=Decimal("3.00"),
                    )
                )
                added = True
            if _seed_phase3_opening_and_purchase(db):
                added = True
            if added:
                db.commit()
                print("Applied Phase 3 seed additions (opening stock & benchmark PO).")
            else:
                print("Database already seeded. Skipping...")
            return

        print("Seeding O2A database...")

        roles_data = [
            {"name": "ADMIN", "description": "Full master data and operational access"},
            {"name": "SALESMAN", "description": "Sales operations access"},
            {"name": "PRODUCTION", "description": "Production and BOM access"},
            {"name": "ACCOUNTANT", "description": "Read-only financial and reporting access"},
            {"name": "OWNER", "description": "High-level executive read access"},
            {"name": "AUDITOR", "description": "Read-only audit and compliance access"},
        ]
        roles: dict[str, Role] = {}
        for rd in roles_data:
            role = Role(id=str(uuid4()), name=rd["name"], description=rd["description"])
            db.add(role)
            roles[rd["name"]] = role
        db.flush()

        password_hash = get_password_hash("password123")
        users_data = [
            {"name": "Admin User", "email": "admin@o2a.com", "phone": "9876543210", "role": "ADMIN"},
            {"name": "Sales User", "email": "sales@o2a.com", "phone": "9876543211", "role": "SALESMAN"},
            {"name": "Production User", "email": "production@o2a.com", "phone": "9876543212", "role": "PRODUCTION"},
            {"name": "Accountant User", "email": "accountant@o2a.com", "phone": "9876543213", "role": "ACCOUNTANT"},
            {"name": "Owner User", "email": "owner@o2a.com", "phone": "9876543214", "role": "OWNER"},
            {"name": "Auditor User", "email": "auditor@o2a.com", "phone": "9876543215", "role": "AUDITOR"},
        ]
        for ud in users_data:
            user = User(
                id=str(uuid4()),
                name=ud["name"],
                email=ud["email"],
                phone=ud["phone"],
                password_hash=password_hash,
                is_active=True,
            )
            db.add(user)
            db.flush()
            db.add(UserRole(id=str(uuid4()), user_id=user.id, role_id=roles[ud["role"]].id))
        db.flush()

        customers_data = [
            {
                "customer_code": "CUS-001",
                "name": "Retailer A",
                "type": "RETAILER",
                "phone": "9444111001",
                "email": "retailera@example.com",
                "address": "123 Anna Nagar",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "pincode": "600001",
                "gstin": "33AABCU9603R1ZP",
            },
            {
                "customer_code": "CUS-002",
                "name": "Distributor B",
                "type": "DISTRIBUTOR",
                "phone": "9444111002",
                "email": "distributorb@example.com",
                "address": "456 MG Road",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560001",
                "gstin": "29AABCU9603R1ZP",
            },
            {
                "customer_code": "CUS-003",
                "name": "Retailer C",
                "type": "RETAILER",
                "phone": "9444111003",
                "email": "retailerc@example.com",
                "address": "789 RS Puram",
                "city": "Coimbatore",
                "state": "Tamil Nadu",
                "pincode": "641002",
                "gstin": None,
            },
            {
                "customer_code": "CUS-004",
                "name": "Distributor D",
                "type": "DISTRIBUTOR",
                "phone": "9444111004",
                "email": "distributord@example.com",
                "address": "321 Madurai Main Road",
                "city": "Madurai",
                "state": "Tamil Nadu",
                "pincode": "625001",
                "gstin": None,
            },
        ]
        for cd in customers_data:
            db.add(Customer(id=str(uuid4()), **cd))
        db.flush()

        products: dict[str, Product] = {}
        products_data = [
            {
                "product_code": "MUR-200",
                "name": "Murukku",
                "description": "Traditional South Indian crispy murukku",
                "category": "Snacks",
                "pack_size": "200 g",
                "pack_size_value": Decimal("200.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("50.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
            {
                "product_code": "MIX-250",
                "name": "Mixture",
                "description": "Savory South Indian snack mix",
                "category": "Snacks",
                "pack_size": "250 g",
                "pack_size_value": Decimal("250.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("60.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
            {
                "product_code": "RIB-200",
                "name": "Ribbon Pakoda",
                "description": "Crispy ribbon-shaped besan snack",
                "category": "Snacks",
                "pack_size": "200 g",
                "pack_size_value": Decimal("200.00"),
                "pack_size_unit": "g",
                "selling_price": Decimal("55.00"),
                "gst_rate": Decimal("5.00"),
                "hsn_code": "19059040",
            },
        ]
        for pd_item in products_data:
            product = Product(id=str(uuid4()), **pd_item)
            db.add(product)
            db.flush()
            products[pd_item["product_code"]] = product
            db.add(
                ProductPrice(
                    id=str(uuid4()),
                    product_id=product.id,
                    price=pd_item["selling_price"],
                    effective_from=date.today(),
                    is_active=True,
                )
            )
        db.flush()

        raw_materials: dict[str, RawMaterial] = {}
        rm_data = [
            {"material_code": "RM-001", "name": "Flour", "description": "Rice & gram flour base", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("50000.00")},
            {"material_code": "RM-002", "name": "Cooking Oil", "description": "Refined cooking oil", "category": "Oil", "base_unit": "ml", "reorder_level": Decimal("20000.00")},
            {"material_code": "RM-003", "name": "Salt and Spice Mix", "description": "Proprietary spice blend", "category": "Spice", "base_unit": "g", "reorder_level": Decimal("5000.00")},
            {"material_code": "RM-004", "name": "Besan (Gram Flour)", "description": "Ground chickpea flour", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("30000.00")},
            {"material_code": "RM-005", "name": "Rice Flour", "description": "Finely ground rice flour", "category": "Grain", "base_unit": "g", "reorder_level": Decimal("40000.00")},
        ]
        for rmd in rm_data:
            rm = RawMaterial(id=str(uuid4()), **rmd)
            db.add(rm)
            raw_materials[rmd["material_code"]] = rm
        db.flush()

        pkg_materials: dict[str, PackagingMaterial] = {}
        pkg_data = [
            {"material_code": "PKG-001", "name": "200 g Pouch", "description": "Laminated food-grade pouch for 200 g product", "base_unit": "piece", "reorder_level": Decimal("1000.00")},
            {"material_code": "PKG-002", "name": "250 g Pouch", "description": "Laminated food-grade pouch for 250 g product", "base_unit": "piece", "reorder_level": Decimal("1000.00")},
            {"material_code": "PKG-003", "name": "Carton", "description": "Master shipping carton (20 packets capacity)", "base_unit": "piece", "reorder_level": Decimal("200.00")},
            {"material_code": "PKG-004", "name": "Label", "description": "Batch & MRP label sticker", "base_unit": "piece", "reorder_level": Decimal("2000.00")},
        ]
        for pkgd in pkg_data:
            pkg = PackagingMaterial(id=str(uuid4()), **pkgd)
            db.add(pkg)
            pkg_materials[pkgd["material_code"]] = pkg
        db.flush()

        suppliers_data = [
            {
                "supplier_code": "SUP-001",
                "name": "Flour Mill Supplies",
                "phone": "9444222001",
                "email": "flour@supplier.com",
                "address": "Industrial Area",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "pincode": "600032",
                "gstin": "33AADCF1234R1Z5",
            },
            {
                "supplier_code": "SUP-002",
                "name": "Oil Traders",
                "phone": "9444222002",
                "email": "oil@supplier.com",
                "address": "Commercial Street",
                "city": "Bengaluru",
                "state": "Karnataka",
                "pincode": "560002",
                "gstin": "29AADCF1234R1Z5",
            },
            {
                "supplier_code": "SUP-003",
                "name": "Packaging Solutions",
                "phone": "9444222003",
                "email": "pack@supplier.com",
                "address": "SIDCO Industrial Estate",
                "city": "Coimbatore",
                "state": "Tamil Nadu",
                "pincode": "641003",
                "gstin": "33AADCF5678R1Z5",
            },
        ]
        for sd in suppliers_data:
            db.add(Supplier(id=str(uuid4()), **sd))
        db.flush()

        murukku = products["MUR-200"]
        bom = BOM(
            id=str(uuid4()),
            bom_code="BOM-MUR-200-V1",
            product_id=murukku.id,
            batch_size=Decimal("1.00"),
            batch_unit="packet",
            expected_output=Decimal("200.00"),
            output_unit="packet",
            version=1,
            is_active=True,
        )
        db.add(bom)
        db.flush()

        bom_items_data = [
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-001"].id, "quantity": Decimal("40.0000"), "unit": "kg"},
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-002"].id, "quantity": Decimal("10.0000"), "unit": "L"},
            {"material_type": "RAW_MATERIAL", "material_id": raw_materials["RM-003"].id, "quantity": Decimal("1.2000"), "unit": "kg"},
            {"material_type": "PACKAGING", "material_id": pkg_materials["PKG-001"].id, "quantity": Decimal("200.0000"), "unit": "piece"},
            {"material_type": "PACKAGING", "material_id": pkg_materials["PKG-003"].id, "quantity": Decimal("10.0000"), "unit": "piece"},
        ]
        for bid in bom_items_data:
            db.add(BOMItem(id=str(uuid4()), bom_id=bom.id, **bid))
        db.flush()

        db.add(
            CompanySettings(
                id=str(uuid4()),
                company_name="O2A Foods Pvt. Ltd.",
                company_address="Plot 14, SIDCO Food Industrial Park, Chennai, Tamil Nadu - 600098",
                company_state="Tamil Nadu",
                company_state_code="33",
                company_gstin="33AABCO1234F1Z5",
                invoice_prefix="INV",
                financial_year="2026-27",
                production_variance_tolerance=Decimal("3.00"),
            )
        )
        db.flush()

        _seed_phase3_opening_and_purchase(db)
        db.commit()
        print("\nDatabase seeded successfully (Phases 1, 2 & 3 benchmark ready)!")
    except Exception as exc:
        db.rollback()
        print(f"\nSeeding failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
